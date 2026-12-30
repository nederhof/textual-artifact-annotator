import { NODE_SIZE, GUIDANCE_SIZE } from '../constants.js';

export class EditorRenderer {

	constructor(editor) {
		this.editor = editor;
	}

	renderShape(shape, fillColor, alpha, strokeColor, 
				dash, finished, withNodes, withHandles) {
		switch (shape.type) {
			case 'rectangle':
				this.renderRectangle(shape, fillColor, alpha, strokeColor, 
						dash, finished, withNodes);
				break;
			case 'polygon':
				this.renderPolygon(shape, fillColor, alpha, strokeColor, 
						dash, finished, withNodes);
				break;
			case 'bezierPath':
				this.renderBezierPath(shape, fillColor, alpha, strokeColor, 
						dash, finished, withNodes, withHandles);
				break;
		}
	}

	renderRectangle(rectangle, fillColor, alpha, strokeColor, dash, finished, withNodes) {
		this.ctx.save();
		if (fillColor) {
			this.ctx.globalAlpha = alpha;
			this.ctx.fillStyle = fillColor;
			this.ctx.fillRect(rectangle.x, rectangle.y, rectangle.width, rectangle.height);
		}
		if (strokeColor) {
			this.ctx.globalAlpha = 1;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.setLineDash(dash);
			this.ctx.strokeRect(rectangle.x, rectangle.y, rectangle.width, rectangle.height);
		}
		if (withNodes) {
			this.ctx.globalAlpha = 1;
			this.ctx.setLineDash([]);
			this.renderRectangleNodes(rectangle, strokeColor || fillColor);
		}
		this.ctx.restore();
	}

	renderRectangleNodes(rectangle, color) {
		for (const [index, node] of rectangle.getIndexedNodes()) {
			const filled = this.editor.activeNode?.shape === rectangle &&
				this.editor.activeNode.index === index;
			this.renderNode(node, color, false, filled);
		}
	}

	renderStraightNodes(shape, color) {
		for (const [index, node] of shape.getIndexedNodes()) {
			const filled = this.editor.activeNode?.shape === shape &&
				this.editor.activeNode.index === index;
			this.renderNode(node, color, false, filled);
		}
	}

	renderBezierNodes(path, color) {
		for (let i = 0; i < path.nodes.length; i++) {
			const node = path.nodes[i];
			const filled = this.editor.activeNode?.shape === path &&
				this.editor.activeNode.index === i;
			this.renderNode(node, color, node.type === 'smooth', filled);
		}
	}

	renderNode(node, color, smooth, filled) {
		const size = NODE_SIZE / this.zoom();
		this.ctx.beginPath();
		if (smooth) {
			this.ctx.arc(node.x, node.y, size / 2, 0, 2 * Math.PI);
		} else {
			this.ctx.rect(node.x - size / 2, node.y - size / 2, size, size);
		}
		if (filled) {
			this.ctx.fillStyle = color;
			this.ctx.fill();
		}
		this.ctx.strokeStyle = color;
		this.ctx.stroke();
	}

	renderHandle(node, handle) {
		const size = NODE_SIZE / this.zoom();
		this.ctx.beginPath();
		this.ctx.arc(handle.x, handle.y, size / 2, 0, 2 * Math.PI);
		this.ctx.fill();
		this.ctx.beginPath();
		this.ctx.moveTo(node.x, node.y);
		this.ctx.lineTo(handle.x, handle.y);
		this.ctx.stroke();
	}

	renderGuidance(node, isHit) {
		const size = GUIDANCE_SIZE / this.zoom();
		if (isHit) {
			this.ctx.beginPath();
			this.ctx.moveTo(node.x - size, node.y - size);
			this.ctx.lineTo(node.x + size, node.y + size);
			this.ctx.stroke();
			this.ctx.beginPath();
			this.ctx.moveTo(node.x - size, node.y + size);
			this.ctx.lineTo(node.x + size, node.y - size);
			this.ctx.stroke();
		} else {
			this.ctx.beginPath();
			this.ctx.moveTo(node.x - size, node.y);
			this.ctx.lineTo(node.x + size, node.y);
			this.ctx.stroke();
			this.ctx.beginPath();
			this.ctx.moveTo(node.x, node.y - size);
			this.ctx.lineTo(node.x, node.y + size);
			this.ctx.stroke();
		}
	}

	zoom() {
		return 1;
	}

}
