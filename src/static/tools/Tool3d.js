import { DRAG_DISTANCE } from "../constants.js";
import { distance } from "../model/utils.js";

export class Tool3d {

	constructor(editor, name) {
		this.editor = editor;
		this.name = name;

		this.dragging = false;
		this.hasDragged = false;
		this.startScreen = { x: 0, y: 0 };
		this.startModel = { x: 0, y: 0, z: 0 };
	}

	onActivate() {
		this.dragging = false;
		this.editor.render();
	}

	onDeactivate() {
		this.dragging = false;
	}

	onPointerDown(event) {}

	onPointerMove(event) {}

	onPointerUp(event) {
		this.dragging = false;
	}

	onPointerCancel() {
		this.dragging = false;
	}

	eventToScreen(event) {
		return this.editor.eventToScreen(event);
	}

	rememberScreen(event) {
		this.startScreen = this.eventToScreen(event);
		this.startModel = this.modelPoint(this.startScreen);
		this.dragging = true;
	}
 
	modelPointEvent(event) {
		return this.modelPoint(this.eventToScreen(event));
	}

	modelPoint(screen) {
		return this.editor.screenToModel(screen);
	}

	modelPointGuidance(screen) {
		return this.editor.screenToModelGuidance(screen);
	}

	screenPoint(model) {
		return this.editor.modelToScreen(model);
	}

	isDrag(event) {
		return distance(this.startScreen, this.editor.eventToScreen(event)) >= DRAG_DISTANCE;
	}

	getHints() {
		return [
			{ key: 'h', action: 'Help' },
		];
	}

}
