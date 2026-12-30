import { Rectangle } from '../model/Rectangle.js';
import { Polygon3d } from '../model/Polygon3d.js';
import { Tool3d } from './Tool3d.js';

export class RectangleTool3d extends Tool3d {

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
			const currentScreen = this.eventToScreen(event);
			const currentModel = this.modelPointGuidance(currentScreen);
			if (currentModel) {
				const [corner1, corner2] = Rectangle.otherCorners(this.startScreen, currentScreen);
				if (corner1 && corner2) {
					const model1 = this.modelPoint(corner1);
					const model2 = this.modelPoint(corner2);
					if (model1 && model2) {
						this.previewRectangle = new Polygon3d(
							this.editor.defaults.outlineColor, this.editor.defaults.fillColor,					
							this.editor.defaults.alpha,															
							this.editor.renderer.modelViewDirection(),											
							this.editor.renderer.modelUpDirection(),
							[this.startModel, model1, currentModel, model2]);
						this.editor.render();
						return;
					}
				}
			}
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
			const currentScreen = this.eventToScreen(event);
			const currentModel = this.modelPointGuidance(currentScreen);
			if (currentModel) {
				const [corner1, corner2] = Rectangle.otherCorners(this.startScreen, currentScreen);
				if (corner1 && corner2) {
					const model1 = this.editor.screenToModel(corner1);
					const model2 = this.editor.screenToModel(corner2);
					if (model1 && model2) {
						const rectangle = new Polygon3d(
							this.editor.defaults.outlineColor, this.editor.defaults.fillColor,					
							this.editor.defaults.alpha,															
							this.editor.renderer.modelViewDirection(),											
							this.editor.renderer.modelUpDirection(),
							[this.startModel, model1, currentModel, model2]);
						this.editor.addShape(rectangle);
						this.editor.render();
						return;
					}
				}
			}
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
