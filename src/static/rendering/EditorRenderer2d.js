import { RED, THIN_STROKE_WIDTH, DASH } from '../constants.js';

import { EditorRenderer } from './EditorRenderer.js';

export class EditorRenderer2d extends EditorRenderer {

	constructor(editor) {
		super(editor);
		this.canvas = editor.canvas;
		this.ctx = this.canvas.getContext('2d');
	}

	resize() {
		const rect = this.canvas.getBoundingClientRect();
		this.canvas.width = rect.width;
		this.canvas.height = rect.height;
		this.render();
	}

	render() {
		if (this.editor.image === null)
			return;
		this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
		this.ctx.save();
		this.ctx.translate(this.editor.view.offsetX, this.editor.view.offsetY);
		this.ctx.scale(this.zoom(), this.zoom());
		this.ctx.drawImage(this.editor.image, 0, 0);
		this.ctx.lineWidth = THIN_STROKE_WIDTH / this.zoom();
		this.renderAnnotations()
		this.ctx.restore();
	}

	renderAnnotations() {
		const dash = [DASH[0] / this.zoom(), DASH[1] / this.zoom()];
		const toolName = this.editor.toolManager?.activeTool?.name;
		const currentShapes = this.editor.idToShapes.get(this.editor.selectedId);
		let temporaryShapes;
		if (toolName !== 'color' && this.editor.guidance)
			temporaryShapes = this.editor.allShapes();
		else
			temporaryShapes = this.editor.temporaryShapes;
		const previewShapes = [this.editor.toolManager?.activeTool?.previewRectangle, 
					this.editor.previewPolygon, this.editor.previewBezier];
		const withNodes = toolName != 'view';
		const withHandles = toolName == 'pointer' && this.editor.handles;
		for (const shape of currentShapes) {
			this.renderShape(shape, shape.fillColor, shape.alpha, shape.outlineColor, 
					[], true, withNodes, withHandles);
		}
		for (const shape of this.editor.scheduledShapes) {
			this.renderShape(shape, RED, 1, null, [], true, false, false);
		}
		for (const shape of temporaryShapes) {
			if (!currentShapes.includes(shape)) {
				this.renderShape(shape, shape.fillColor, shape.alpha, shape.outlineColor, 
						[], true, false, false);
			}
		}
		for (const shape of previewShapes) {
			if (shape) {
				this.renderShape(shape, null, 1.0, shape.outlineColor || shape.fillColor, 
						dash, false, withNodes, false);
			}
		}
		if (!['view', 'color'].includes(toolName) && this.editor.guidance) {
			const hitShape = this.editor.guidanceHit?.shape;
			const hitIndex = this.editor.guidanceHit?.index;
			for (const shape of this.editor.allShapes()) {
				for (const [index, node] of shape.getIndexedNodes()) {
					const isHit = shape == hitShape && index == hitIndex;
					this.renderGuidance(node, isHit);
				}
			}
		}
	}

	renderPolygon(polygon, fillColor, alpha, strokeColor, dash, finished, withNodes) {
		if (polygon.nodes.length === 0) {
			return;
		}
		this.ctx.save();
		this.ctx.beginPath();
		const first = polygon.nodes[0];
		this.ctx.moveTo(first.x, first.y);
		for (let i = 1; i < polygon.nodes.length; i++) {
			const node = polygon.nodes[i];
			this.ctx.lineTo(node.x, node.y);
		}
		if (finished && polygon.nodes.length > 1) {
			this.ctx.closePath();
			if (fillColor) {
				this.ctx.globalAlpha = alpha;
				this.ctx.fillStyle = fillColor;
				this.ctx.fill();
			}
		}
		if (strokeColor) {
			this.ctx.globalAlpha = 1;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.setLineDash(dash);
			this.ctx.stroke();
		}
		if (withNodes) {
			this.ctx.globalAlpha = 1;
			this.ctx.setLineDash([]);
			this.renderStraightNodes(polygon, strokeColor || fillColor);
		}
		this.ctx.restore();
	}

	renderBezierPath(path, fillColor, alpha, strokeColor, dash, finished, withNodes, withHandles) {
		if (path.nodes.length === 0) {
			return;
		}
		this.ctx.save();
		this.ctx.beginPath();
		const first = path.nodes[0];
		this.ctx.moveTo(first.x, first.y);
		for (let i = 1; i < path.nodes.length; i++) {
			const prev = path.nodes[i - 1];
			const node = path.nodes[i];
			this.ctx.bezierCurveTo(
				prev.outHandleX, prev.outHandleY,
				node.inHandleX, node.inHandleY,
				node.x, node.y);
		}
		if (finished && path.nodes.length > 1) {
			const last = path.nodes[path.nodes.length - 1];
			this.ctx.bezierCurveTo(
				last.outHandleX, last.outHandleY,
				first.inHandleX, first.inHandleY,
				first.x, first.y
			);
			this.ctx.closePath();
			if (fillColor) {
				this.ctx.globalAlpha = alpha;
				this.ctx.fillStyle = fillColor;
				this.ctx.fill();
			}
		}
		if (strokeColor) {
			this.ctx.globalAlpha = 1;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.setLineDash(dash);
			this.ctx.stroke();
		}
		if (withNodes || withHandles) {
			this.ctx.globalAlpha = 1;
			this.ctx.setLineDash([]);
		}
		if (withNodes) {
			this.renderBezierNodes(path, strokeColor || fillColor);
		}
		this.ctx.strokeStyle = strokeColor || fillColor;
		this.ctx.fillStyle = strokeColor || fillColor;
		if (withHandles) {
			this.renderBezierHandles(path);
		}
		this.ctx.restore();
	}

	renderBezierHandles(path) {
		for (let i = 0; i < path.nodes.length; i++) {
			const node = path.nodes[i];
			const inNode = { x: node.inHandleX, y: node.inHandleY };
			const outNode = { x: node.outHandleX, y: node.outHandleY };
			this.renderHandle(node, inNode);
			this.renderHandle(node, outNode);
		}
	}

	zoom() {
		return this.editor.view.zoom;
	}

}
