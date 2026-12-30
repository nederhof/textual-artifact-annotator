import { MIN_RECTANGLE_SIZE } from '../constants.js';
import { Rectangle } from '../model/Rectangle.js';
import { Tool2d } from './Tool2d.js';

export class RectangleTool2d extends Tool2d {

	constructor(editor) {
		super(editor, 'rectangle');
		this.previewRectangle = null;
	}

	onPointerDown(event) {
		this.rememberScreen(event);
		this.previewRectangle = null;
		this.editor.setActiveNode(null);
	}

	onPointerMove(event) {
		if (!this.dragging) {
			return;
		}
		if (this.isDrag(event)) {
			this.previewRectangle = Rectangle.fromCorners(
				this.startWorld, this.worldPointEvent(event), 
				this.editor.defaults.outlineColor, this.editor.defaults.fillColor, 
				this.editor.defaults.alpha);
			this.editor.render();
			return;
		} 
		if (this.previewRectangle !== null) {
			this.previewRectangle = null;
			this.editor.render();
		}
	}
 
	onPointerUp(event) {
		if (!this.dragging) {
			return;
		}
		if (this.isDrag(event)) {
			const rectangle = Rectangle.fromCorners(
				this.startWorld, this.worldPointEvent(event), 
				this.editor.defaults.outlineColor, this.editor.defaults.fillColor,
				this.editor.defaults.alpha);
			if (rectangle.width >= MIN_RECTANGLE_SIZE && rectangle.height >= MIN_RECTANGLE_SIZE)
				this.editor.addShape(rectangle);
		}
		this.dragging = false;
		this.previewRectangle = null;
		this.editor.render();
	}

	onPointerCancel() {
		this.dragging = false;
		this.previewRectangle = null;
		this.editor.render();
	}

	getHints() {
		return [
			{ key: 'Drag', action: 'Add rectangle' },
			{ key: 'Shift', action: 'Display all' },
			...super.getHints()
		];
	}

}
