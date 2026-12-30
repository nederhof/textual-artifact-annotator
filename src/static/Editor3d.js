import { BLACK } from './constants.js';
import { decodeHandle } from './model/utils.js';
import { shapeFromJSON } from './model/ShapeFactory3d.js';
import { select_near } from './tools/utils.js';
import { Editor } from './Editor.js';

export class Editor3d extends Editor {

	constructor() {
		super();
		this.threeCanvas = null;
		this.annotationCanvas = null;

		this.colorOptionPanel = null;
		this.backgroundPanel = null;
		this.tiltPanel = null;
	}

	/* Screen */

	zoom(direction) {
		this.renderer.zoomCamera(direction);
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

	screenToModelGuidance(screen) {
		if (this.guidance) {
			for (const shape of this.allShapes()) {
				for (const p of shape.getNodes()) {
					if (select_near(this.modelToScreen(p), screen)) {
						return { x: p.x, y: p.y, z: p.z };
					}
				}
			}
		}
		return this.screenToModel(screen);
	}

	setMode(mode) {
		this.renderer.controls.enableRotate = mode === 'navigation'
		this.renderer.controls.enablePan = mode === 'navigation'
		this.annotationCanvas.classList.toggle('annotation-mode', mode === 'annotation');
		this.annotationCanvas.classList.toggle('navigation-mode', mode === 'navigation');
	}

	/* Shapes */

	insertPolygonNode(shape, index, point) {
		const node = this.screenToModel(point);
		if (node) {
			this.pushUndoState();
			shape.insertNode(index, node);
			this.annotationsChanged();
			return true;
		} else {
			return false;
		}
	}

	insertBezierNode(shape, index, fraction, type) {
		const [pre, cur, [path1, path2]] = shape.prepareInsertNode(index, fraction, n => this.modelToScreen(n));
		const newNode = this.screenToModel(path2[0]);
		if (newNode) {
			this.pushUndoState();
			shape.completeInsertNode(index, newNode, type, pre, cur, path1, path2);
			this.annotationsChanged();
			return true;
		} else {
			return false;
		}
	}

	shapesInRectangle(rectangle) {
		const included = [];
		this.idToShapes.forEach((shapes, id) => {
			for (const shape of shapes) {
				for (const p of shape.getNodes()) {
					const pScreen = this.modelToScreen(p);
					if (rectangle.contains(pScreen)) {
						included.push(shape);
						break;
					}
				}
			}
		});
		return included;
	}

	findGuidance(screen) {
		if (this.guidance) {
			for (const shape of this.allShapes()) {
				for (const [index, node] of shape.getIndexedNodes()) {
					if (select_near(this.modelToScreen(node), screen)) {
						if (this.guidanceHit?.shape != shape || this.guidanceHit?.index != index) {
							this.guidanceHit = { shape, index };
							this.render();
						}
						return;
					}
				}
			}
			if (this.guidanceHit) {
				this.guidanceHit = null;
				this.render();
			}
		}
	}

	/* Markers */

	activeNodeAt(p) {
		if (this.activeNode && this.activeNode.node &&
				select_near(p, this.modelToScreen(this.activeNode.node))) {
			return this.activeNode;
		}
		for (const shape of this.idToShapes.get(this.selectedId)) {
			for (const [index, node] of shape.getIndexedNodes()) {
				const screen = this.modelToScreen(node);
				if (this.handles && shape.type === 'bezierPath') {
					const nodes = shape.nodes;
					const n = nodes.length;
					const prev = nodes[(index-1+n) % n];
					const next = nodes[(index+1) % n];
					const screenPrev = this.modelToScreen(prev);
					const screenNext = this.modelToScreen(next);
					const screenIn = decodeHandle(screen, screenPrev,	
							{ x: node.inHandleX, y: node.inHandleY });
					const screenOut = decodeHandle(screen, screenNext, 
							{ x: node.outHandleX, y: node.outHandleY });
					if (select_near(p, screenIn)) {
						return this.handleNode(shape, index, 'in');
					} else if (select_near(p, screenOut)) {
						return this.handleNode(shape, index, 'out');
					}
				} else {
					if (select_near(p, screen)) {
						return this.editNode(node, shape, index);
					}
				}
			}
		}
		return null;
	}

	setActiveNode(node) {
		if (node) {
			this.colorOptionPanel.set(node.shape.outlineColor, node.shape.fillColor, node.shape.alpha);
		} else {
			this.colorOptionPanel.set(this.defaults.outlineColor, this.defaults.fillColor, this.defaults.alpha);
		}
		this.activeNode = node;
		this.render();
	}

	editNode(n, s, i) {
		let hasMoved = false;
		const node = n;
		const shape = s;
		const index = i;
		const activeNode = {
			type: 'node',
			node: node,
			shape: shape,
			index: index,
			move: (screen, model) => {
				if (shape.canAdjust(index, model)) {
					if (!hasMoved) {
						this.pushUndoState();
					}
					shape.adjust(index, model);
					hasMoved = true;
					this.render();
				}
			},
			end: () => {
				if (hasMoved) {
					this.annotationsChanged();
				}
			},
			select: () => {
				if (activeNode != this.activeNode) {
					this.setActiveNode(activeNode);
				} else {
					this.setActiveNode(null);
				}
			},
			del: () => {
				this.pushUndoState();
				this.replaceShape(shape, shape.remove(index));
				this.annotationsChanged();
				this.setActiveNode(null);
			},
			color: () => {
				this.pushUndoState();
				shape.outlineColor = this.defaults.outlineColor;
				shape.fillColor = this.defaults.fillColor;
				shape.alpha = this.defaults.alpha;
				this.annotationsChanged();
				this.render();
			},
			colors: (colors, suppressUndo) => {
				if (!suppressUndo) this.pushUndoState();
				shape.outlineColor = colors.outlineColor;
				shape.fillColor = colors.fillColor;
				shape.alpha = colors.alpha;
				this.annotationsChanged();
				this.render();
			},
			polygon: () => {
				if (['rectangle', 'bezierPath'].includes(shape.type)) {
					this.pushUndoState();
					const newShape = shape.toPolygon();
					this.replaceShape(shape, newShape);
					this.annotationsChanged();
				}
				this.setActiveNode(null);
			},
			corner: () => {
				this.pushUndoState();
				const newShape = ['rectangle', 'polygon'].includes(shape.type) ? shape.toBezierPath() : shape;
				newShape.changeType(index, 'corner', n => this.modelToScreen(n));
				this.replaceShape(shape, newShape);
				this.annotationsChanged();
				this.setActiveNode(null);
			},
			smooth: () => {
				this.pushUndoState();
				const newShape = ['rectangle', 'polygon'].includes(shape.type) ? shape.toBezierPath() : shape;
				newShape.changeType(index, 'smooth', n => this.modelToScreen(n));
				this.replaceShape(shape, newShape);
				this.annotationsChanged();
				this.setActiveNode(null);
			}
		};
		return activeNode;
	}

	handleNode(sh, i, si) {
		let hasMoved = false;
		const shape = sh;
		const index = i;
		const side = si;
		const activeNode = {
			type: 'handle',
			shape: shape,
			index: index,
			side: side,
			move: (screen, model) => {
				if (!hasMoved)
					this.pushUndoState();
				shape.adjustHandle(index, side, screen, n => this.modelToScreen(n));
				hasMoved = true;
				this.render();
			},
			end: () => {
				if (hasMoved) {
					this.annotationsChanged();
				}
			},
			select: () => {
				if (activeNode != this.activeNode) {
					this.setActiveNode(activeNode);
				} else {
					this.setActiveNode(null);
				}
			},
			del: () => { },
			color: () => { },
			colors: (colors, suppressUndo) => { },
			polygon: () => { },
			corner: () => { },
			smooth: () => { },
		};
		return activeNode;
	}

	/* Colors and tilt */

	setBackgroundColor(color) {
		this.renderer.setBackgroundColor(color);
		this.annotationsChanged();
	}

	resetTiltPanel() {
		this.tiltPanel.set(0);
	}

	/* Loading */

	async loadGraphics() {
		await this.renderer.loadModel('/graphics');
	}

	fromJSON(shape) {
		return shapeFromJSON(shape);
	}

	setColorFromJSON(data) {
		super.setColorFromJSON(data);
		const backgroundColor = data.backgroundColor ?? BLACK;
		this.backgroundPanel.set(backgroundColor);
		this.setBackgroundColor(backgroundColor);
	}

	/* Storing */

	annotationsToJSON() {
		return { 
			outlineColor: this.defaults.outlineColor,
			fillColor: this.defaults.fillColor,
			alpha: this.defaults.alpha,
			backgroundColor: this.backgroundPanel.get(),
			idAndShapes: this.idsToJSON() 
		};
	}

}
