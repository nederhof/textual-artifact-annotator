import { ZOOM_MARGIN } from './constants.js';
import { getBounds, boundsIncludes } from './model/utils.js';
import { shapeFromJSON } from './model/ShapeFactory.js';
import { eventToScreen } from './utils.js';

import { Viewer } from './Viewer.js';

export class Viewer2d extends Viewer {

	constructor() {
		super();
		this.app = null;
		this.canvas = null;
		this.image = null;
		this.view = {
			zoom: 1,
			offsetX: 0,
			offsetY: 0
		};
		this.animationFrame = null;
	}

	screenToWorld(screen) {
		return {
			x: (screen.x - this.view.offsetX) / this.view.zoom,
			y: (screen.y - this.view.offsetY) / this.view.zoom };
	}

	worldToScreen(world) {
		return {
			x: world.x * this.view.zoom + this.view.offsetX,
			y: world.y * this.view.zoom + this.view.offsetY };
	}

	worldBounds() {
		return { x: -this.view.offsetX / this.view.zoom, y: -this.view.offsetY / this.view.zoom, 
				width: this.canvas.clientWidth / this.view.zoom, height: this.canvas.clientHeight / this.view.zoom }
	}

	async loadGraphics() {
		const image = new Image();
		const loaded =
			new Promise( (resolve, reject) => {
					image.onload = () => resolve();
					image.onerror = reject;
			});
		image.src = './' + this.graphics;
		await loaded;
		this.image = image;
		this.resetView();
	}

	resetView() {
		this.view.zoom = this.getMinZoom();
		this.view.offsetX = 0;
		this.view.offsetY = 0;
		this.clampView();
		this.render();
	}

	handleResize() {
		if (!this.image)
			return;
		this.view.zoom = Math.max(this.view.zoom, this.getMinZoom());
		this.clampView();
		this.render();
	}

	clampView() {
		if (!this.image) {
			return;
		}
		const imageWidth = this.image.width * this.view.zoom;
		const imageHeight = this.image.height * this.view.zoom;
		this.view.offsetX = this.clampAxis(this.view.offsetX, imageWidth, this.canvas.clientWidth);
		this.view.offsetY = this.clampAxis(this.view.offsetY, imageHeight, this.canvas.clientHeight);
	}

	clampAxis(offset, imageSize, canvasSize) {
		if (imageSize <= canvasSize) {
			return (canvasSize - imageSize) / 2;
		}
		return Math.min(0, Math.max(canvasSize - imageSize, offset));
	}

	handleZoom(event) {
		event.preventDefault();
		if (!this.image || event.deltaY === 0)
			return;
		const screen = { x: event.offsetX, y: event.offsetY };
		const zoomFactor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
		const minZoom = this.getMinZoom();
		const maxZoom = Math.max(20, minZoom);
		const newZoom = Math.min(maxZoom, Math.max(minZoom, this.view.zoom * zoomFactor));
		const world = this.screenToWorld(screen);
		this.view.zoom = newZoom;
		this.view.offsetX = screen.x - world.x * newZoom;
		this.view.offsetY = screen.y - world.y * newZoom;
		this.clampView();
		this.render();
	}

	getMinZoom() {
		return Math.min(this.canvas.clientWidth / this.image.width, this.canvas.clientHeight / this.image.height);
	}

	move(dx, dy) {
		this.view.offsetX += dx * this.canvas.clientWidth;
		this.view.offsetY += dy * this.canvas.clientHeight;
		this.clampView();
		this.render();
	}

	centerOnShape(x, y, zoom) {
		const startZoom = this.view.zoom;
		const targetZoom = Math.min(Math.max(zoom, this.getMinZoom()), startZoom);
		const startX = this.view.offsetX;
		const startY = this.view.offsetY;
		const imageWidth = this.image.width * targetZoom;
		const imageHeight = this.image.height * targetZoom;
		const targetX = this.clampAxis(this.canvas.clientWidth / 2 - x * targetZoom,
			imageWidth, this.canvas.clientWidth);
		const targetY = this.clampAxis(this.canvas.clientHeight / 2 - y * targetZoom,
			imageHeight, this.canvas.clientHeight);
		const duration = 700;
		const startTime = performance.now()
		this.cancelAnimation();
		const animate = (now) => {
			const t = Math.min((now - startTime) / duration, 1);
			const progress = 1 - Math.pow(1 - t, 3);
			this.view.offsetX = startX + (targetX - startX) * progress;
			this.view.offsetY = startY + (targetY - startY) * progress;
			this.view.zoom = startZoom + (targetZoom - startZoom) * progress;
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

	zoom(factor) {
		if (!this.image)
			return;
		const cx = this.canvas.clientWidth / 2;
		const cy = this.canvas.clientHeight / 2;
		const oldZoom = this.view.zoom;
		const minZoom = this.getMinZoom();
		const maxZoom = Math.max(20, minZoom);
		const newZoom = Math.max(minZoom, Math.min(maxZoom, oldZoom * factor));
		const scale = newZoom / oldZoom;
		this.view.zoom = newZoom;
		this.view.offsetX = cx - (cx - this.view.offsetX) * scale;
		this.view.offsetY = cy - (cy - this.view.offsetY) * scale;
		this.clampView();
		this.render();
	}

	zoomToFit(width, height) {
		if (width > 0 && height > 0)
			return Math.min(this.canvas.clientWidth / width, this.canvas.clientHeight / height);
		else
			return this.view.zoom;
	}

	hoverImage(event) {
		const world = this.screenToWorld(eventToScreen(event));
		const hoverId = this.hitTester.test(world);
		this.setHoverId(hoverId);
	}

	clickImage(event) {
		const world = this.screenToWorld(eventToScreen(event));
		const clickId = this.hitTester.test(world);
		if (clickId !== null) {
			this.setTextId(clickId);
			this.updateInstanceIndicator();
			this.scrollText(clickId);
		}
	}

	navigateImage() {
		const len = this.idToAnnotations[this.focusedId]?.length ?? 0;
		if (len > 0) {
			this.focusedIndex = this.focusedIndex === null ? 0 : (this.focusedIndex+1) % len;
			const nodes = this.idToAnnotations[this.focusedId][this.focusedIndex].
				flatMap(shape => shape.getNodes());
			const bounds = getBounds(nodes);
			const zoom = this.zoomToFit(ZOOM_MARGIN * bounds.width, ZOOM_MARGIN * bounds.height);
			const x = bounds.x + bounds.width / 2;
			const y = bounds.y + bounds.height / 2;
			this.centerOnShape(x, y, zoom);
		}
	}

	instancesOutsideScreen() {
		for (const shapes of this.idToAnnotations[this.focusedId] ?? [])
			if (!boundsIncludes(this.worldBounds(), getBounds(shapes.flatMap(shape => shape.getNodes())))) 
				return true;
		return false;
	}

	/* Loading */

	shapeFromJSON(json) {
		return shapeFromJSON(json);
	}

}
