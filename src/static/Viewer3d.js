import { getBounds3d, getCorners3d, boundsIncludes } from './model/utils.js';
import { shapeFromJSON } from './model/ShapeFactory3d.js';

import { Viewer } from './Viewer.js';

export class Viewer3d extends Viewer {

	constructor() {
		super();
		this.app = null;
		this.threeCanvas = null;
		this.annotationCanvas = null;
		this.caps = '';
	}

	modelToScreen(model) {
		return this.renderer.modelToScreen(model);
	}

	eventToScreen(event) {
		return this.renderer.eventToScreen(event);
	}

	screenToModel(screen) {
		return this.renderer.screenToModel(screen);
	}

	async loadGraphics() {
		await this.renderer.loadModel('./' + this.graphics, this.caps);
	}

	resetView() {
		this.renderer.resetView();
	}

	resetTiltPanel() {
		this.tiltPanel.set(0);
	}

	zoom(direction) {
		this.renderer.zoomCamera(direction);
	}

	hoverModel(event) {
		const hoverId = this.hitTester.test(this.eventToScreen(event));
		this.setHoverId(hoverId);
	}

	clickModel(event) {
		const clickId = this.hitTester.test(this.eventToScreen(event));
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
			const shapes = this.idToAnnotations[this.focusedId][this.focusedIndex];
			if (shapes.length > 0) {
				const nodes = shapes.flatMap(shape => shape.getNodes());
				const bounds = getBounds3d(nodes);
				const view = shapes[0].view;
				const up = shapes[0].up; // not used for now
				this.renderer.focusOnShape(bounds, view);
			}
		}
	}

	/* Annotations */

	makeAnnotations(id) {
		super.makeAnnotations(id);
		this.renderer.scheduleVisibilityUpdate();
	}

	instancesOutsideScreen() {
		for (const shapes of this.idToAnnotations[this.focusedId] ?? [])
			for (const shape of shapes)
				if (!this.renderer.isShapeOnScreen(shape))
					return true;
		return false;
	}

	/* Loading */

	async loadContent() {
		await super.loadContent();
		const tiltControl = document.getElementById('tilt-control');
		const tilt = document.getElementById('tilt');
		if ((this.params?.tiltmin ?? '0') !== '0' ||
				(this.params?.tiltmax ?? '0') !== '0') {
			if (this.params?.tiltmin)
				tilt.setAttribute("min", this.params.tiltmin);
			if (this.params?.tiltmax)
				tilt.setAttribute("max", this.params.tiltmax);
			this.resetTiltPanel();
			tiltControl.hidden = false;
		}
		if (this.params?.caps)
			this.caps = this.params.caps.split(',');
	}

	shapeFromJSON(json) {
		return shapeFromJSON(json);
	}

}
