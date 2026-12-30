import { BLACK } from './constants.js';
import { select_near } from './tools/utils.js';
import { shapeFromJSON } from './model/ShapeFactory.js';
import { Editor } from './Editor.js';

export class Editor2d extends Editor {

	constructor() {
		super();
		this.image = null;
		this.canvas = null;
		this.view = {
			zoom: 1,
			offsetX: 0,
			offsetY: 0
		};

		this.colorOptionPanel = null;
	}

	/* Screen */

	worldToScreen(world) {
		return {
			x: world.x * this.view.zoom + this.view.offsetX,
			y: world.y * this.view.zoom + this.view.offsetY };
	}

	screenToWorld(screen) {
		return {
			x: (screen.x - this.view.offsetX) / this.view.zoom,
			y: (screen.y - this.view.offsetY) / this.view.zoom };
	}

	screenToWorldRound(screen) {
		const world = this.screenToWorld(screen);
		return { x: Math.round(world.x), y: Math.round(world.y) };
	}

	screenToWorldGuidance(screen) {
		if (this.guidance) {
			for (const shape of this.allShapes()) {
				for (const p of shape.getNodes()) {
					if (select_near(this.worldToScreen(p), screen)) {
						return { x: p.x, y: p.y };
					}
				}
			}
		}
		return this.screenToWorldRound(screen);
	}

	resetView() {
		this.view.zoom = this.getMinZoom();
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
		if (!this.image || event.deltaY === 0) {
			return;
		}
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

	zoom(direction) {
		this.handleZoom({ deltaY: -direction, offsetX: this.canvas.width / 2, offsetY: this.canvas.height / 2 });
	}

	getMinZoom() {
		return Math.min(this.canvas.clientWidth / this.image.width, this.canvas.clientHeight / this.image.height);
	}

	/* Shapes */

	insertPolygonNode(shape, index, node) {
		this.pushUndoState();
		shape.insertNode(index, node);
		this.annotationsChanged();
	}
	
	insertBezierNode(shape, index, fraction, type) {
		this.pushUndoState();
		shape.insertNode(index, fraction, type);
		this.annotationsChanged();
	}
	
	shapesInRectangle(rectangle) {
		const included = [];
		this.idToShapes.forEach((shapes, id) => {
			for (const shape of shapes) {
				for (const p of shape.getNodes()) {
					if (rectangle.contains(p)) {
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
					if (select_near(this.worldToScreen(node), screen)) {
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
				select_near(p, this.worldToScreen(this.activeNode.node))) {
			return this.activeNode;
		}
		for (const shape of this.idToShapes.get(this.selectedId)) {
			for (const [index, node] of shape.getIndexedNodes()) {
				if (this.handles && shape.type === 'bezierPath') {
					const screenIn = this.worldToScreen({ x: node.inHandleX, y: node.inHandleY });
					const screenOut = this.worldToScreen({ x: node.outHandleX, y: node.outHandleY });
					if (select_near(p, screenIn)) {
						return this.handleNode(shape, index, 'in');
					} else if (select_near(p, screenOut)) {
						return this.handleNode(shape, index, 'out');
					}
				} else {
					const screen = this.worldToScreen(node);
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
			node: node,
			shape: shape,
			index: index,
			move: (p) => {
				if (shape.canAdjust(index, p)) {
					if (!hasMoved) {
						this.pushUndoState();
					}
					shape.adjust(index, p);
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
				newShape.changeType(index, 'corner');
				this.replaceShape(shape, newShape);
				this.annotationsChanged();
				this.setActiveNode(null);
			},
			smooth: () => {
				this.pushUndoState();
				const newShape = ['rectangle', 'polygon'].includes(shape.type) ? shape.toBezierPath() : shape;
				newShape.changeType(index, 'smooth');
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
			shape: shape,
			index: index,
			side: side,
			move: (p) => {
				if (!hasMoved)
					this.pushUndoState();
				shape.adjustHandle(index, side, p);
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

	/* Colors */

	/* Loading */

	async loadGraphics() {
		const image = new Image();
		const loaded =
			new Promise( (resolve, reject) => {
					image.onload = () => resolve();
					image.onerror = reject;
			});
		image.src = '/graphics';
		await loaded;
		this.image = image;
		this.resetView();
	}

	fromJSON(shape) {
		return shapeFromJSON(shape);
	}

	/* Storing */

	annotationsToJSON() {
		return { 
			outlineColor: this.defaults.outlineColor,
			fillColor: this.defaults.fillColor,
			alpha: this.defaults.alpha,
			idAndShapes: this.idsToJSON() 
		};
	}

}
