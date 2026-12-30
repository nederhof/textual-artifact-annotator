import { BLACK } from './constants.js';

export class Editor {

	constructor() {
		this.toolManager = null;
		this.renderer = null;

		this.defaults = { 
			outlineColor: BLACK,
			fillColor: null,
			alpha: 0.5,
		};

		this.ids = [];
		this.idToShapes = new Map();
		this.selectedId = null;

		this.undoStack = [];
		this.redoStack = [];
		this.updateUndoRedoButtons();
		this.onChange = null;

		this.previewPolygon = null;
		this.previewBezier = null;
		this.scheduledShapes = [];
		this.temporaryShapes = [];
		this.activeNode = null;
		this.guidanceHit = null;
		this.guidance = false;
		this.handles = false;
	}

	/* Screen */
	
	render() {
		this.renderer?.render();
	}

	/* Shapes */

	allShapes() {
		const all = [];
		this.idToShapes.forEach((shapes, id) => {
			for (const shape of shapes) {
				all.push(shape);
			}
		});
		return all;
	}

	addShape(shape) {
		this.pushUndoState();
		this.idToShapes.get(this.selectedId).push(shape);
		this.annotationsChanged();
	}

	replaceShape(oldShape, newShape) {
		const ids = this.idToShapes.keys();
		for (const id of ids) {
			const oldShapes = this.idToShapes.get(id);
			for (let i = 0; i < oldShapes.length; i++) {
				if (oldShapes[i] == oldShape) {
					if (newShape) {
						oldShapes[i] = newShape;
						return;
					} else {
						oldShapes.splice(i, 1);
						return;
					}
				}
			}
		}
	}
	
	del() {
		this.activeNode?.del();
		this.deleteScheduledShapes();
	}

	deleteScheduledShapes() {
		if (this.scheduledShapes.length > 0) {
			this.pushUndoState();
			for (const shape of this.scheduledShapes) {
				this.replaceShape(shape, null);
			}
			this.scheduledShapes = [];
			this.annotationsChanged();
			this.render();
		}
	}

	colorTemporaryShapes() {
		if (this.temporaryShapes.length > 0) {
			this.pushUndoState();
			for (const shape of this.temporaryShapes) {
				shape.outlineColor = this.defaults.outlineColor;
				shape.fillColor = this.defaults.fillColor;
				shape.alpha = this.defaults.alpha;
			}
			this.temporaryShapes = [];
			this.annotationsChanged();
		}
		this.render();
	}

	/* Markers */

	clearAuxiliaryMarkers() {
		this.previewPolygon = null;
		this.previewBezier = null;
		this.scheduledShapes = [];
		this.temporaryShapes = [];
		this.setActiveNode(null);
	}

	showGuidance(b) {
		this.guidance = b;
		if (!b) this.guidanceHit = null;
		this.render();
	}

	showHandles(b) {
		this.handles = b;
		this.render();
	}

	/* Colors */

	setColors(colors, suppressUndo) {
		if (this.activeNode) {
			this.activeNode.colors(colors, suppressUndo);
		} else {
			this.defaults.outlineColor = colors.outlineColor;
			this.defaults.fillColor = colors.fillColor;
			this.defaults.alpha = colors.alpha;
			this.annotationsChanged();
		}
	}

	defaultColor() {
		return this.defaults.outlineColor || this.defaults.fillColor;
	}

	/* Items */

	selectItem(id, button) {
		if (id != this.selectedId) {
			document.querySelectorAll('.item').forEach(item => item.classList.remove('selected'));
			button.classList.add('selected');
			this.selectedId = id;
			this.clearAuxiliaryMarkers();
		}
	}

	setItem(id) {
		const button = document.querySelector(`.item[data-id="${id}"]`);
		this.selectItem(id, button);
		button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}

	next() {
		const i = this.ids.indexOf(this.selectedId);
		if (i+1 < this.ids.length)
			this.setItem(this.ids[i+1]);
	}

	previous() {
		const i = this.ids.indexOf(this.selectedId);
		if (i-1 >= 0)
			this.setItem(this.ids[i-1]);
	}

	/* Undo/redo */

	updateUndoRedoButtons() {
		document.getElementById('undo').disabled = this.undoStack.length === 0;
		document.getElementById('redo').disabled = this.redoStack.length === 0;
	}

	undo() {
		if (this.undoStack.length > 0) {
			this.redoStack.push(this.stateToString());
			const state = JSON.parse(this.undoStack.pop());
			this.setStateFromJSON(state);
			this.annotationsChanged();
			this.render();
			this.updateUndoRedoButtons();
		}
	}

	redo() {
		if (this.redoStack.length > 0) {
			this.undoStack.push(this.stateToString());
			const state = JSON.parse(this.redoStack.pop());
			this.setStateFromJSON(state);
			this.annotationsChanged();
			this.render();
			this.updateUndoRedoButtons();
		}
	}

	pushUndoState() {
		this.undoStack.push(this.stateToString());
		if (this.undoStack.length > 100)
			this.undoStack.shift();
		this.redoStack = []
		this.updateUndoRedoButtons();
	}

	stateToString() {
		return JSON.stringify(this.stateToJSON());
	}

	annotationsChanged() {
		this.onChange?.();
	}

	/* Loading */

	async loadItems() {
		const response = await fetch('/items');
		const data = await response.json();
		this.setItemsFromJSON(data);
	}

	setItemsFromJSON(data) {
		const font = data.font;
		const itemBar = document.getElementById('item-bar');
		let firstItem = null;
		for (const item of data.items) {
			if (item.type === 'label') {
				const span = document.createElement('span');
				span.className = 'label';
				span.textContent = item.text;
				if (data.direction === 'rl') {
					itemBar.prepend(span);
				} else {
					itemBar.appendChild(span);
				}
			} else {
				this.ids.push(item.id);
				this.idToShapes.set(item.id, []);
				const button = document.createElement('button');
				if (font === 'hieroglyphic') {
					button.className = 'item hieroglyphic';
				} else {
					button.className = 'item';
				}
				button.textContent = item.text;
				button.dataset.id = item.id;
				button.addEventListener('click', () => this.selectItem(item.id, button));
				if (data.direction === 'rl') {
					itemBar.prepend(button);
				} else {
					itemBar.appendChild(button);
				}
				if (!firstItem) {
					firstItem = button;
				}
			}
		}
		if (firstItem)
			firstItem.click();
		if (data.direction === 'rl')
			itemBar.scrollLeft = itemBar.scrollWidth;
	}

	async loadAnnotations() {
		const response = await fetch('/annotations');
		const data = await response.json();
		this.setAnnotationsFromJSON(data);
	}

	setAnnotationsFromJSON(data) {
		this.setColorFromJSON(data);
		this.setShapesFromJSON(data);
	}

	setColorFromJSON(data) {
		this.defaults.outlineColor = data.outlineColor ?? null;
		this.defaults.fillColor = data.fillColor ?? null;
		this.defaults.alpha = data.alpha ?? 0.5;
		if (this.defaults.outlineColor == null && this.defaults.fillColor == null) {
			this.defaults.outlineColor = BLACK;
		}
		this.colorOptionPanel.set(this.defaults.outlineColor, this.defaults.fillColor, this.defaults.alpha);
	}

	setStateFromJSON(data) {
		this.setShapesFromJSON(data);
		this.setItem(data.selectedId);
		this.previewPolygon = data.previewPolygon ? this.fromJSON(data.previewPolygon) : null;
		this.previewBezier = data.previewBezier ? this.fromJSON(data.previewBezier) : null;
		this.scheduledShapes = [];
		this.temporaryShapes = [];
		this.setActiveNode(null);
	}

	setShapesFromJSON(data) {
		if (data.idAndShapes) {
			for (const idshapes of data.idAndShapes) {
				const id = idshapes.id;
				const shapes = idshapes.shapes;
				if (this.idToShapes.has(id)) {
					this.idToShapes.set(id, []);
					const shapeList = this.idToShapes.get(id);
					for (const shape of shapes) {
						shapeList.push(this.fromJSON(shape));
					}
				}
			}
		}
	}

	/* Storing */

	stateToJSON() {
		return { 
			idAndShapes: this.idsToJSON(),
			selectedId: this.selectedId,
			previewPolygon: this.previewPolygonToJSON(),
			previewBezier: this.previewBezierToJSON(),
		};
	}

	idsToJSON() {
		let idAndShapes = [];
		this.idToShapes.forEach((shapes, id) => {
			const shapesJSON = shapes.map(shape => shape.toJSON());
			idAndShapes.push({ id: id, shapes: shapesJSON });
		});
		return idAndShapes;
	}

	previewPolygonToJSON() {
		return this.previewPolygon?.toJSON() ?? null;
	}

	previewBezierToJSON() {
		return this.previewBezier?.toJSON() ?? null;
	}

}
