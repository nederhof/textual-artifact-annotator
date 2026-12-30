import { RED, THIN_STROKE_WIDTH, DASH } from '../constants.js';
import { decodeHandle } from '../model/utils.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { EditorRenderer } from './EditorRenderer.js';

export class EditorRenderer3d extends EditorRenderer {

	constructor(editor) {
		super(editor);
		this.threeCanvas = editor.threeCanvas;
		this.annotationCanvas = editor.annotationCanvas;
		this.ctx = this.annotationCanvas.getContext('2d');
		this.makeRenderer();
		this.makeScene();
		this.makeControls();
		this.model = null;
		this.objectGroup = null;
		this.floor = null;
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
		this.controls.addEventListener('change', () => this.render());
	}

	async loadModel(url) {
		const loader = new GLTFLoader();
		const gltf = await loader.loadAsync(url);
		this.model = gltf.scene;
		const box = new THREE.Box3().setFromObject(this.model);
		const center = box.getCenter(new THREE.Vector3());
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
		const box = new THREE.Box3().setFromObject(this.objectGroup);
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

	resetView() {
		this.objectGroup.rotation.set(0, 0, 0);
		this.editor.resetTiltPanel();
		this.objectGroup.updateMatrixWorld(true);
		this.resetCameraPosition();
		const box = new THREE.Box3().setFromObject(this.objectGroup);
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

	modelToScreen(model) {
		const world = this.model.localToWorld(new THREE.Vector3(model.x, model.y, model.z));
		const norm = world.project(this.camera);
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

	screenToModel(screen) {
		if (this.model == null)
			return null;
		const rect = this.annotationCanvas.getBoundingClientRect();
		this.pointer.x = screen.x / rect.width * 2 - 1;
		this.pointer.y = 1 - screen.y / rect.height * 2;
		this.raycaster.setFromCamera(this.pointer, this.camera);
		const intersections = this.raycaster.intersectObject(this.model, true);
		if (intersections.length === 0)
			return null;
		return this.model.worldToLocal(intersections[0].point.clone());
	}

	modelViewDirection() {
		const direction = this.camera.getWorldDirection(new THREE.Vector3());
		const inverse = this.model.matrixWorld.clone().invert();
		return direction.transformDirection(inverse);
	}

	modelUpDirection() {
		const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
		const inverse = this.model.matrixWorld.clone().invert();
		return up.transformDirection(inverse);
	}

	render() {
		this.renderer3d.render(this.scene, this.camera);
		this.ctx.clearRect(0, 0, this.annotationCanvas.width, this.annotationCanvas.height);
		this.ctx.save();
		this.ctx.lineWidth = THIN_STROKE_WIDTH;
		this.renderAnnotations();
		this.ctx.restore();
	}

	renderAnnotations() {
		const dash = DASH;
		const toolName = this.editor.toolManager?.activeTool?.name;
		const currentShapes = this.editor.idToShapes.get(this.editor.selectedId) ?? [];
		let temporaryShapes;
		if (toolName !== 'color' && this.editor.guidance)
			temporaryShapes = this.editor.allShapes();
		else
			temporaryShapes = this.editor.temporaryShapes;
		const previewRectangle = this.editor.toolManager?.activeTool?.previewRectangle;
		const previewShapes = [this.editor.previewPolygon, this.editor.previewBezier];
		const withNodes = toolName != 'view';
		const withHandles = toolName == 'pointer' && this.editor.handles;
		for (const shape of currentShapes) {
			this.renderShape(shape, shape.fillColor, shape.alpha, shape.outlineColor, 
					[], true, withNodes, withHandles);
		}
		for (const shape of this.editor.scheduledShapes) {
			this.renderShape(shape, RED, 1, null, [], true, false, false);
		}
		for (const shape of temporaryShapes) {
			if (!currentShapes.includes(shape)) {
				this.renderShape(shape, shape.fillColor, shape.alpha, shape.outlineColor, 
						[], true, false, false);
			}
		}
		if (previewRectangle) {
			this.renderShape(previewRectangle, null, 1.0, 
					previewRectangle.outlineColor || previewRectangle.fillColor, 
					dash, true, false, false);
		}
		for (const shape of previewShapes) {
			if (shape) {
				this.renderShape(shape, null, 1.0, shape.outlineColor || shape.fillColor, 
						dash, false, withNodes, false);
			}
		}
		if (!['view', 'color'].includes(toolName) && this.editor.guidance) {
			const hitShape = this.editor.guidanceHit?.shape;
			const hitIndex = this.editor.guidanceHit?.index;
			for (const shape of this.editor.allShapes()) {
				for (const [index, node] of shape.getIndexedNodes()) {
					const isHit = shape == hitShape && index == hitIndex;
					this.renderGuidance(node, isHit);
				}
			}
		}
	}

	renderPolygon(polygon, fillColor, alpha, strokeColor, dash, finished, withNodes) {
		if (polygon.nodes.length === 0) {
			return;
		}
		this.ctx.save();
		this.ctx.beginPath();
		const nodes = polygon.nodes.map(n => this.modelToScreen(n));
		const first = nodes[0];
		this.ctx.moveTo(first.x, first.y);
		for (let i = 1; i < nodes.length; i++) {
			const node = nodes[i];
			this.ctx.lineTo(node.x, node.y);
		}
		if (finished && nodes.length > 1) {
			this.ctx.closePath();
			if (fillColor) {
				this.ctx.globalAlpha = alpha;
				this.ctx.fillStyle = fillColor;
				this.ctx.fill();
			}
		}
		if (strokeColor) {
			this.ctx.globalAlpha = 1;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.setLineDash(dash);
			this.ctx.stroke();
		}
		if (withNodes) {
			this.ctx.globalAlpha = 1;
			this.ctx.setLineDash([]);
			this.renderStraightNodes(polygon, strokeColor || fillColor);
		}
		this.ctx.restore();
	}

	renderBezierPath(path, fillColor, alpha, strokeColor, dash, finished, withNodes, withHandles) {
		if (path.nodes.length === 0) {
			return;
		}
		this.ctx.save();
		this.ctx.beginPath();
		const screenNodes = path.nodes.map(node => this.modelToScreen(node));
		const first = path.nodes[0];
		const firstScreen = screenNodes[0];
		this.ctx.moveTo(firstScreen.x, firstScreen.y);
		for (let i = 1; i < path.nodes.length; i++) {
			const prev = path.nodes[i - 1];
			const node = path.nodes[i];
			const prevScreen = screenNodes[i-1];
			const nodeScreen = screenNodes[i];
			const outHandle = decodeHandle(prevScreen, nodeScreen, { x: prev.outHandleX, y: prev.outHandleY });
			const inHandle = decodeHandle(nodeScreen, prevScreen, { x: node.inHandleX, y: node.inHandleY });
			this.ctx.bezierCurveTo(
				outHandle.x, outHandle.y,
				inHandle.x, inHandle.y,
				nodeScreen.x, nodeScreen.y);
		}
		if (finished && path.nodes.length > 1) {
			const last = path.nodes[path.nodes.length - 1];
			const lastScreen = screenNodes[path.nodes.length - 1];
			const outHandle = decodeHandle(lastScreen, firstScreen, { x: last.outHandleX, y: last.outHandleY });
			const inHandle = decodeHandle(firstScreen, lastScreen, { x: first.inHandleX, y: first.inHandleY });
			this.ctx.bezierCurveTo(
				outHandle.x, outHandle.y,
				inHandle.x, inHandle.y,
				firstScreen.x, firstScreen.y
			);
			this.ctx.closePath();
			if (fillColor) {
				this.ctx.globalAlpha = alpha;
				this.ctx.fillStyle = fillColor;
				this.ctx.fill();
			}
		}
		if (strokeColor) {
			this.ctx.globalAlpha = 1;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.setLineDash(dash);
			this.ctx.stroke();
		}
		if (withNodes || withHandles) {
			this.ctx.globalAlpha = 1;
			this.ctx.setLineDash([]);
		}
		if (withNodes) {
			this.renderBezierNodes(path, strokeColor || fillColor);
		}
		this.ctx.strokeStyle = strokeColor || fillColor;
		this.ctx.fillStyle = strokeColor || fillColor;
		if (withHandles) {
			this.renderBezierHandles(path);
		}
		this.ctx.restore();
	}

	renderNode(node, color, smooth, filled) {
		super.renderNode(this.modelToScreen(node), color, smooth, filled);
	}

	renderBezierHandles(path) {
		for (let i = 0; i < path.nodes.length; i++) {
			const prev = path.nodes[(i-1+path.nodes.length) % path.nodes.length];
			const node = path.nodes[i];
			const next = path.nodes[(i+1) % path.nodes.length];
			const inHandle = { x: node.inHandleX, y: node.inHandleY };
			const outHandle = { x: node.outHandleX, y: node.outHandleY };
			this.renderHandle(node, prev, inHandle);
			this.renderHandle(node, next, outHandle);
		}
	}

	renderHandle(node, neighbor, handle) {
		const screenNode = this.modelToScreen(node);
		const screenNeighbor = this.modelToScreen(neighbor);
		const screenHandle = decodeHandle(screenNode, screenNeighbor, handle);
		super.renderHandle(screenNode, screenHandle);
	}

	renderGuidance(node, isHit) {
		super.renderGuidance(this.modelToScreen(node), isHit);
	}

}
