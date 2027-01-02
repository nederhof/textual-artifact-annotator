import { STROKE_WIDTH, THIN_STROKE_WIDTH, DASH } from '../constants.js';
import { decodeHandle } from '../model/utils.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class ViewerRenderer3d {

	constructor(viewer) {
		this.viewer = viewer;
		this.threeCanvas = viewer.threeCanvas;
		this.annotationCanvas = viewer.annotationCanvas;
		this.ctx = this.annotationCanvas.getContext('2d');
		this.makeRenderer();
		this.makeScene();
		this.makeControls();
		this.model = null;
		this.objectGroup = null;
		this.floor = null;
		this.maxSegmentLength = 1;
		this.shapeToFine = new WeakMap();
		this.animationFrame = null;
		this.visibilityCache = new WeakMap();
		this.visibilityTimer = null;
		this.visibilityGeneration = 0; // TODO
	}

	makeRenderer() {
		this.renderer3d = new THREE.WebGLRenderer({ canvas: this.threeCanvas, antialias: true });
		this.renderer3d.setPixelRatio(window.devicePixelRatio);
	}

	makeScene() {
		this.scene = new THREE.Scene();
		this.scene.background = new THREE.Color(0xEEEEEE);
		this.scene.add(new THREE.HemisphereLight(0xFFFFFF, 0x888888, 2));
		const size = 2; // arbitrary
		this.camera = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, 0.01, 1000);
		this.raycaster = new THREE.Raycaster();
		this.pointer = new THREE.Vector2();
	}

	makeControls() {
		this.controls = new OrbitControls(this.camera, this.threeCanvas);
		this.controls.maxPolarAngle = Math.PI / 2 - 0.01;
		this.controls.addEventListener('change', () => {
			this.scheduleVisibilityUpdate();
			this.render();
		});
		this.controls.listenToKeyEvents(window);
		this.controls.keyPanSpeed = 20;
	}

	async loadModel(url, caps) {
		const loading = document.getElementById('model-loading');
		loading.hidden = false;
		const progress = document.getElementById('model-progress');
		const percentage = document.getElementById('model-percentage');
		progress.value = 0;
		percentage.textContent = '0%';
		try {
			const loader = new GLTFLoader();
			const gltf = await loader.loadAsync(url, event => {
				if (event.total > 0) {
					const value = Math.min(100, 100 * event.loaded / event.total);
					progress.value = value;
					percentage.textContent = `${Math.round(value)}%`;
				}
			});
			percentage.textContent = 'Preparing model…';
			this.model = gltf.scene;
			this.completeModel(caps);
		} finally {
			loading.hidden = true;
		}
	}

	completeModel(caps) {
		const box = new THREE.Box3().setFromObject(this.model, true);
		const size = box.getSize(new THREE.Vector3());
		this.maxSegmentLength = size.length() / 50;
		const center = box.getCenter(new THREE.Vector3());
		for (const cap of caps)
			this.makeCap(box, cap);
		this.objectGroup = new THREE.Group();
		this.objectGroup.position.copy(center);
		this.model.position.sub(center);
		this.objectGroup.add(this.model);
		this.scene.add(this.objectGroup);
		this.makeFloor(box);
		this.resize();
		this.resetView();
	}

	makeFloor(box) {
		const size = box.getSize(new THREE.Vector3());
		const center = box.getCenter(new THREE.Vector3());
		const floorGeometry = new THREE.PlaneGeometry(size.x * 1.2, size.z * 1.2);
		const floorMaterial = new THREE.MeshBasicMaterial({
			color: 0x888888,
			transparent: true,
			opacity: 0.8,
			side: THREE.DoubleSide,
			depthWrite: false
		});
		this.floor = new THREE.Mesh(floorGeometry, floorMaterial);
		this.floor.rotation.x = -Math.PI / 2;
		this.floor.position.set(center.x, center.y - size.y / 2, center.z);
		this.scene.add(this.floor);
	}

	updateFloorPosition() {
		const box = new THREE.Box3().setFromObject(this.objectGroup);
		const size = box.getSize(new THREE.Vector3());
		const gap = Math.min(size.x, size.y, size.z) * 0.05;
		this.floor.position.y = box.min.y - gap;
	}

	setBackgroundColor(color) {
		this.scene.background.set(color);
		this.render();
	}

	resize() {
		const rect = this.annotationCanvas.getBoundingClientRect();
		const width = rect.width;
		const height = rect.height;
		if (width === 0 || height === 0) 
			return;
		this.annotationCanvas.width = width;
		this.annotationCanvas.height = height;
		this.renderer3d.setSize(width, height, false);
		const aspect = width / height;
		let size = 2;
		this.camera.left = -size * aspect / 2;
		this.camera.right = size * aspect / 2;
		this.camera.top = size / 2;
		this.camera.bottom = -size / 2;
		this.camera.updateProjectionMatrix();
		this.render();
	}

	zoomCamera(step) {
		this.camera.zoom *= Math.pow(1.3, step);
		this.camera.updateProjectionMatrix();
		this.controls.update();
		this.render();
	}

	resetCameraPosition() {
		const box = new THREE.Box3().setFromObject(this.objectGroup, true);
		const center = box.getCenter(new THREE.Vector3());
		const size = box.getSize(new THREE.Vector3());
		const distance = Math.max(size.x, size.y, size.z) * 1.5;
		this.camera.position.set(
			center.x,
			center.y + Math.max(distance, 1),
			center.z,
		);
		this.controls.target.copy(center);
		this.controls.update();
	}

	setObjectOrientation(x_degrees, y_degrees, z_degrees) {
		const x = x_degrees * Math.PI / 180; 
		const y = y_degrees * Math.PI / 180; 
		const z = z_degrees * Math.PI / 180; 
		this.objectGroup.rotation.set(x, y, z);
		this.updateFloorPosition();
		this.render();
	}

	focusOnShape(bounds, view) {
		const center = {
			x: (bounds.xMin + bounds.xMax) / 2,
			y: (bounds.yMin + bounds.yMax) / 2,
			z: (bounds.zMin + bounds.zMax) / 2
		};
		const { target, direction } = this.getShapeView(center, view);
		const zoom = this.getFittingZoom(bounds, direction);
		this.animateCamera(target, direction, zoom);
	}

	getShapeView(center, view) {
		this.model.updateWorldMatrix(true, false);
		const quaternion = new THREE.Quaternion();
		this.model.getWorldQuaternion(quaternion);
		const target = new THREE.Vector3(center.x, center.y, center.z)
				.applyMatrix4(this.model.matrixWorld);
		const direction = new THREE.Vector3(view.x, view.y, view.z)
				.applyQuaternion(quaternion).negate().normalize();
		return { target, direction };
	}

	getFittingZoom(bounds, direction) {
		const camera = this.camera;
		const temporaryCamera = camera.clone();
		temporaryCamera.position.copy(direction);
		temporaryCamera.up.copy(this.camera.up);
		temporaryCamera.lookAt(0, 0, 0);

		const right = new THREE.Vector3(1, 0, 0).applyQuaternion(temporaryCamera.quaternion);
		const vertical = new THREE.Vector3(0, 1, 0).applyQuaternion(temporaryCamera.quaternion);

		const center = new THREE.Vector3(
			(bounds.xMin + bounds.xMax) / 2,
			(bounds.yMin + bounds.yMax) / 2,
			(bounds.zMin + bounds.zMax) / 2
		).applyMatrix4(this.model.matrixWorld);

		let minX = Infinity;
		let maxX = -Infinity;
		let minY = Infinity;
		let maxY = -Infinity;

		for (const x of [bounds.xMin, bounds.xMax]) {
			for (const y of [bounds.yMin, bounds.yMax]) {
				for (const z of [bounds.zMin, bounds.zMax]) {
					const point = new THREE.Vector3(x, y, z)
						.applyMatrix4(this.model.matrixWorld)
						.sub(center);
	 
					const px = point.dot(right);
					const py = point.dot(vertical);
	 
					minX = Math.min(minX, px);
					maxX = Math.max(maxX, px);
					minY = Math.min(minY, py);
					maxY = Math.max(maxY, py);
				}
			}
		}

		const margin = 1.2;

		const width = (maxX - minX) * margin;
		const height = (maxY - minY) * margin;

		const fittingZoom = Math.min(
			width > 0 ? (camera.right - camera.left) / width : Infinity,
			height > 0 ? (camera.top - camera.bottom) / height : Infinity
		);

		return Math.min(camera.zoom, fittingZoom);
	}

	animateCamera(target, direction, zoom) {
		const camera = this.camera;
		const controls = this.controls;
		const startTarget = controls.target.clone();
		const startDirection = camera.position.clone().sub(startTarget);
		const distance = startDirection.length();
		startDirection.normalize();

		const startSpherical = new THREE.Spherical().setFromVector3(startDirection);
		const endSpherical = new THREE.Spherical().setFromVector3(direction);
		let deltaTheta = endSpherical.theta - startSpherical.theta;
		deltaTheta = THREE.MathUtils.euclideanModulo(deltaTheta + Math.PI, 2 * Math.PI) - Math.PI;

		const startZoom = camera.zoom;
		const duration = 700;
		this.cancelAnimation();
		const startTime = performance.now();

		const animate = (now) => {
			const t = Math.min((now - startTime) / duration, 1);
			const progress = 1 - Math.pow(1 - t, 3);
			controls.target.lerpVectors(startTarget, target, progress);
			const spherical = new THREE.Spherical(1,
				THREE.MathUtils.lerp(startSpherical.phi, endSpherical.phi, progress),
				startSpherical.theta + deltaTheta * progress
			);
			const currentDirection = new THREE.Vector3().setFromSpherical(spherical);
			camera.position.copy(controls.target).addScaledVector(currentDirection, distance);
			camera.zoom = startZoom + (zoom - startZoom) * progress;
			camera.updateProjectionMatrix();
			controls.update();
			this.render();
			if (t < 1) {
				this.animationFrame = requestAnimationFrame(animate);
			} else {
				this.animationFrame = null;
			}
		};

		this.animationFrame = requestAnimationFrame(animate);
	}

	cancelAnimation() {
		if (this.animationFrame !== null) {
			cancelAnimationFrame(this.animationFrame);
			this.animationFrame = null;
		}
	}

	resetView() {
		this.objectGroup.rotation.set(0, 0, 0);
		this.viewer.resetTiltPanel();
		this.objectGroup.updateMatrixWorld(true);
		this.resetCameraPosition();
		const box = new THREE.Box3().setFromObject(this.objectGroup, true);
		const size = box.getSize(new THREE.Vector3());
		const visibleHeight = this.camera.top - this.camera.bottom;
		const visibleWidth = this.camera.right - this.camera.left;
		const zoomX = visibleWidth / size.x;
		const zoomZ = visibleHeight / size.z;
		this.camera.zoom = Math.min(zoomX, zoomZ) * 0.9;
		this.camera.updateProjectionMatrix();
		this.updateFloorPosition();
		this.controls.update();
		this.render();
	}

	modelToScreen(model, camera=this.camera) {
		const world = this.model.localToWorld(new THREE.Vector3(model.x, model.y, model.z));
		const norm = world.project(camera);
		const rect = this.annotationCanvas.getBoundingClientRect();
		return {
			x: (norm.x + 1) * rect.width / 2,
			y: (1 - norm.y) * rect.height / 2
		};
	}

	eventToScreen(event) {
		const rect = this.annotationCanvas.getBoundingClientRect();
		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	screenToModel(screen, camera=this.camera) {
		if (this.model == null)
			return null;
		const rect = this.annotationCanvas.getBoundingClientRect();
		this.pointer.x = screen.x / rect.width * 2 - 1;
		this.pointer.y = 1 - screen.y / rect.height * 2;
		this.raycaster.setFromCamera(this.pointer, camera);
		const intersections = this.raycaster.intersectObject(this.model, true);
		if (intersections.length === 0)
			return null;
		return this.model.worldToLocal(intersections[0].point.clone());
	}

	render() {
		this.renderer3d.render(this.scene, this.camera);
		this.ctx.clearRect(0, 0, this.annotationCanvas.width, this.annotationCanvas.height);
		this.ctx.save();
		this.renderAnnotations();
		this.ctx.restore();
	}

	renderAnnotations() {
		const dash = DASH;
		for (const [id, shapess] of Object.entries(this.viewer.idToAnnotations ?? {})) {
			const hasFocus = this.viewer.focusedId === id;
			const hover = !hasFocus && this.viewer.hoverId === id;
			this.ctx.lineWidth = hasFocus ? STROKE_WIDTH : THIN_STROKE_WIDTH;
			for (const shapes of shapess) {
				for (const shape of shapes) {
					if (this.isShapeVisible(shape)) {
						let fillColor, fillAlpha, strokeColor, strokeAlpha;
						if (hover) {
							fillColor = shape.fillColor || shape.outlineColor;
							fillAlpha = 0.5;
							strokeColor = null;
							strokeAlpha = 1;
						} else {
							fillColor = hasFocus ? shape.fillColor : null;
							fillAlpha = hasFocus ? shape.alpha : 1;
							strokeColor = shape.outlineColor;
							strokeAlpha = hasFocus ? 1 : 0.6;
						}
						this.renderShape(shape, fillColor, fillAlpha, strokeColor, strokeAlpha);
					}
				}
			}
		}
	}

	renderShape(shape, fillColor, fillAlpha, strokeColor, strokeAlpha) {
		if (!this.shapeToFine.has(shape)) {
			const camera = this.makeShapeCamera(shape);
			const modelToScreen = p => this.modelToScreen(p, camera);
			const screenToModel = p => this.screenToModel(p, camera);
			const fine = shape.toFine(this.maxSegmentLength, modelToScreen, screenToModel);
			this.shapeToFine.set(shape, fine);
		}
		const fine = this.shapeToFine.get(shape);
		switch (shape.type) {
			case 'polygon':
				this.renderPolygon(fine, fillColor, fillAlpha, strokeColor, strokeAlpha);
				break;
			case 'bezierPath':
				this.renderBezierPath(fine, fillColor, fillAlpha, strokeColor, strokeAlpha);
				break;
		}
	}

	renderPolygon(polygon, fillColor, fillAlpha, strokeColor, strokeAlpha) {
		this.ctx.save();
		this.ctx.beginPath();
		const screenNodes = polygon.nodes.map(n => this.modelToScreen(n));
		const first = screenNodes[0];
		this.ctx.moveTo(first.x, first.y);
		for (let i = 1; i < screenNodes.length; i++) {
			const node = screenNodes[i];
			this.ctx.lineTo(node.x, node.y);
		}
		this.ctx.closePath();
		if (fillColor) {
			this.ctx.globalAlpha = fillAlpha;
			this.ctx.fillStyle = fillColor;
			this.ctx.fill();
		}
		if (strokeColor) {
			this.ctx.globalAlpha = strokeAlpha;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.stroke();
		}
		this.ctx.restore();
	}

	renderBezierPath(path, fillColor, fillAlpha, strokeColor, strokeAlpha) {
		this.ctx.save();
		this.ctx.beginPath();
		const screenNodes = path.nodes.map(node => this.modelToScreen(node));
		this.ctx.moveTo(screenNodes[0].x, screenNodes[0].y);
		for (let i = 0; i < path.nodes.length; i++) {
			const prev = path.nodes[i];
			const node = path.nodes[(i+1) % path.nodes.length];
			const prevScreen = screenNodes[i];
			const nodeScreen = screenNodes[(i+1) % path.nodes.length];
			const outHandle = decodeHandle(prevScreen, nodeScreen, { x: prev.outHandleX, y: prev.outHandleY });
			const inHandle = decodeHandle(nodeScreen, prevScreen, { x: node.inHandleX, y: node.inHandleY });
			this.ctx.bezierCurveTo(
				outHandle.x, outHandle.y,
				inHandle.x, inHandle.y,
				nodeScreen.x, nodeScreen.y);
		}
		this.ctx.closePath();
		if (fillColor) {
			this.ctx.globalAlpha = fillAlpha;
			this.ctx.fillStyle = fillColor;
			this.ctx.fill();
		}
		if (strokeColor) {
			this.ctx.globalAlpha = strokeAlpha;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.stroke();
		}
		this.ctx.restore();
	}

	scheduleVisibilityUpdate(delay=150) {
		const generation = ++this.visibilityGeneration;
		clearTimeout(this.visibilityTimer);
		this.visibilityTimer = setTimeout(() => {
			this.updateVisibilityGradually(generation);
			this.render();
		}, delay);
	}

	updateVisibilityGradually(generation) {
		if (generation !== this.visibilityGeneration)
			return;
		const cache = new WeakMap();
		const shapes = [];
		for (const shapess of Object.values(this.viewer.idToAnnotations ?? {}))
			for (const group of shapess)
				for (const shape of group)
					if (this.isShapeFacingCamera(shape) && this.isShapeOnScreen(shape))
						shapes.push(shape);
		let index = 0;
		const batchPerFrame = 15;
		const process = () => {
			if (generation !== this.visibilityGeneration)
				return;
			const end = Math.min(index + batchPerFrame, shapes.length);
			while (index < end) {
				const shape = shapes[index++];
				cache.set(shape, this.isShapeUnobstructed(shape));
			}
			if (index < shapes.length) {
				requestAnimationFrame(process);
			} else {
				this.visibilityCache = cache;
				this.render();
			}
		};
		requestAnimationFrame(process);
	}

	isShapeVisible(shape) {
		return this.isShapeFacingCamera(shape) &&
				this.isShapeOnScreen(shape) &&
				(this.visibilityCache.get(shape) ?? true);
	}

	isShapeFacingCamera(shape) {
		const currentView = this.camera.getWorldDirection(new THREE.Vector3());
		const inverse = this.model.matrixWorld.clone().invert();
		currentView.transformDirection(inverse);
		const shapeView = new THREE.Vector3(shape.view.x, shape.view.y, shape.view.z).normalize();
		const threshold = Math.cos(THREE.MathUtils.degToRad(80));
		return currentView.dot(shapeView) >= threshold;
	}

	isShapeOnScreen(shape) {
		const width = this.annotationCanvas.width;
		const height = this.annotationCanvas.height;
		const points = shape.getNodes().map(node => this.modelToScreen(node));
		const xMin = Math.min(...points.map(p => p.x));
		const xMax = Math.max(...points.map(p => p.x));
		const yMin = Math.min(...points.map(p => p.y));
		const yMax = Math.max(...points.map(p => p.y));
		return xMax >= 0 && xMin <= this.annotationCanvas.width
			&& yMax >= 0 && yMin <= this.annotationCanvas.height;
	}

	isShapeUnobstructed(shape) {
		for (const node of shape.getNodes()) {
			const screen = this.modelToScreen(node);
			const projected = this.screenToModel(screen);
			if (projected) {
				const distance = new THREE.Vector3(node.x, node.y, node.z).distanceTo(projected);
				if (distance > 0.001)
					return false;
			}
		}
		return true;
	}

	makeShapeCamera(shape) {
		const view = new THREE.Vector3(shape.view.x, shape.view.y, shape.view.z).normalize();
		const up = new THREE.Vector3(shape.up.x, shape.up.y, shape.up.z).normalize();
		const camera = this.camera.clone();
		const position = view.clone().negate();
		const rotation = new THREE.Matrix4().lookAt(position, new THREE.Vector3(), up);
		const quaternion = new THREE.Quaternion().setFromRotationMatrix(rotation);
		const modelRotation = new THREE.Quaternion();
		this.model.getWorldQuaternion(modelRotation);
		camera.quaternion.copy(modelRotation).multiply(quaternion);
		const target = this.controls.target.clone();
		const distance = this.camera.position.distanceTo(target);
		const direction = new THREE.Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
		camera.position.copy(target).addScaledVector(direction, distance);
		camera.updateMatrixWorld(true);
		return camera;
	}

	makeCap(box, direction) {
		const size = box.getSize(new THREE.Vector3());
		const center = box.getCenter(new THREE.Vector3());
		const geometry = new THREE.PlaneGeometry(1, 1);
		const material = new THREE.MeshStandardMaterial({ color: 0x777777, side: THREE.FrontSide, roughness: 1 });
		const cap = new THREE.Mesh(geometry, material);
		switch (direction) {
			case '+x':
			case '-x': // right side of lying anthropomorphic object
				cap.scale.set(size.z, size.y, 1);
				cap.position.set(direction === '+x' ? box.max.x : box.min.x, center.y, center.z);
				cap.rotation.y = direction === '+x' ? Math.PI / 2 : -Math.PI / 2;
				break;
			case '+y':
			case '-y': // back side of lying anthropomorphic object
				cap.scale.set(size.x, size.z, 1);
				cap.position.set(center.x, direction === '+y' ? box.max.y : box.min.y, center.z);
				cap.rotation.x = direction === '+y' ? -Math.PI / 2 : Math.PI / 2;
				break;
			case '+z': // below feet of lying anthropomorphic object
			case '-z':
				cap.scale.set(size.x, size.y, 1);
				cap.position.set(center.x, center.y, direction === '+z' ? box.max.z : box.min.z);
				cap.rotation.y = direction === '+z' ? 0 : Math.PI;
				break;
			default:
				return;
		}
		this.model.add(cap);
	}

}
