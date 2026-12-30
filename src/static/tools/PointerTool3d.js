import { Rectangle } from '../model/Rectangle.js';
import { Tool3d } from './Tool3d.js';

export class PointerTool3d extends Tool3d {

	constructor(editor) {
		super(editor, 'pointer');
		this.draggedNode = null;
		this.previewRectangle = null;
	}

	onDeactivate() {
		this.reset();
	}

	onPointerDown(event) {
		this.hasDragged = false;
		this.rememberScreen(event);
		this.draggedNode = this.editor.activeNodeAt(this.eventToScreen(event));
		if (this.draggedNode != this.editor.activeNode) {
			this.editor.setActiveNode(null);
		} 
		this.reset();
	}

	onPointerMove(event) {
		if (!this.dragging) {
			return;
		}
		if (this.isDrag(event)) {
			this.hasDragged = true;
			if (this.draggedNode) {
				const screen = this.eventToScreen(event);
				const model = this.modelPoint(screen);
				if (model || this.draggedNode.type == 'handle') {
					this.draggedNode.move(screen, model);
					this.rememberScreen(event);
				}
			} else {
				const color = this.editor.defaultColor();
				this.previewRectangle = Rectangle.fromCorners(
					this.startScreen, this.eventToScreen(event), color, null, 1);
				this.editor.scheduledShapes = this.editor.shapesInRectangle(this.previewRectangle);
			}
			this.editor.render();
		}
	}

	onPointerUp(event) {
		if (!this.dragging) {
			return;
		}
		if (this.hasDragged) {
			if (this.draggedNode) {
				this.draggedNode.end();
			} else {
				this.previewRectangle = null;
				this.editor.render();
			}
		} else if (this.draggedNode) {
			this.draggedNode.select();
		} else {
			this.editor.setActiveNode(null);
		}
		this.dragging = false;
		this.draggedNode = null;
	}
	
	onPointerCancel() {
		this.dragging = false;
		this.draggedNode = null;
		if (this.previewRectangle) {
			this.previewRectangle = null;
			this.editor.render();
		}
	}

	reset() {
		if (this.previewRectangle || this.editor.scheduledShapes.length > 0) {
			this.previewRectangle = null;
			this.editor.scheduledShapes = [];
			this.editor.render();
		}
	}

	getHints() {
		return [
			{ key: 'Click', action: 'Select' },
			{ key: 'Drag', action: 'Move / Select area' },
			{ key: 'Delete', action: 'Delete' },
			{ key: 'Shift', action: 'Display all' },
			{ key: 'q', action: 'Display handles' },
			...super.getHints()
		];
	}

}
