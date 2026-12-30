import { Rectangle } from '../model/Rectangle.js';
import { Tool3d } from './Tool3d.js';

export class ColorTool3d extends Tool3d {

	constructor(editor) {
		super(editor, 'color');
		this.selectedNode = null;
		this.previewRectangle = null;
	}

	onActivate() {
		this.editor.setActiveNode(null);
		super.onActivate();
	}

	onDeactivate() {
		this.reset();
	}

	onPointerDown(event) {
		this.hasDragged = false;
		this.rememberScreen(event);
		this.selectedNode = this.editor.activeNodeAt(this.eventToScreen(event));
		this.reset();
	}

	onPointerMove(event) {
		if (!this.dragging) {
			return;
		}
		if (this.isDrag(event)) {
			this.hasDragged = true;
			const color = this.editor.defaultColor();
			this.previewRectangle = Rectangle.fromCorners(
				this.startScreen, this.eventToScreen(event), color, null, 1);
			this.editor.temporaryShapes = this.editor.shapesInRectangle(this.previewRectangle);
			this.editor.render();
		}
	}

	onPointerUp(event) {
		if (!this.dragging) {
			return;
		}
		if (this.hasDragged) {
			this.previewRectangle = null;
			this.editor.colorTemporaryShapes();
		} else if (this.selectedNode) {
			this.selectedNode.color();
		}
		this.dragging = false;
		this.selectedNode = null;
	}

	onPointerCancel() {
		this.dragging = false;
		this.selectedNode = null;
		if (this.previewRectangle) {
			this.previewRectangle = null;
			this.editor.render();
		}
	}

	reset() {
		if (this.previewRectangle || this.editor.temporaryShapes.length > 0) {
			this.previewRectangle = null;
			this.editor.temporaryShapes = [];
			this.editor.render();
		}
	}

	getHints() {
		return [
			{ key: 'Click', action: 'Color' },
			{ key: 'Drag', action: 'Color area' },
			...super.getHints()
		];
	}

}
