import { updateBezierEdge } from './utils.js';
import { Shape } from './Shape.js';
import { BezierNode } from './BezierNode.js';
import { BezierPath } from './BezierPath.js';

export class Polygon extends Shape {

	constructor(outlineColor, fillColor, alpha, nodes) {
		super('polygon', outlineColor, fillColor, alpha);
		this.nodes = nodes;
	}

	addNode(node) {
		this.nodes.push(node);
	}

	insertNode(index, node) {
		this.nodes.splice(index, 0, node);
	}

	getIndexedNodes() {
		return [...this.nodes.entries()];
	}

	getNodes() {
		return this.nodes;
	}

	toBezierPath() {
		const bezierNodes = this.nodes.map(n => BezierNode.fromPoint(n, 'corner'));
		const path = new BezierPath(this.outlineColor, this.fillColor, this.alpha, bezierNodes);
		for (let i = 0; i < bezierNodes.length; i++)
			path.updateAt(i);
		return path;
	}

	remove(index) {
		if (this.nodes.length > 3) {
			const nodes = this.nodes.filter((_, i) => i !== index);
			return new Polygon(this.outlineColor, this.fillColor, this.alpha, nodes);
		} else {
			return null;
		}
	}

	canAdjust(index, p) {
		return true;
	}

	adjust(index, p) {
		this.nodes[index] = { x: p.x, y: p.y };
	}

	area() {
		let area = 0;																				 
		for (let i = 0; i < this.nodes.length; i++) {													 
			const a = this.nodes[i];																		 
			const b = this.nodes[(i + 1) % this.nodes.length];												 
			area += a.x * b.y - b.x * a.y;															 
		}																							 
		return Math.abs(area) / 2;
	}

	getBounds() {
		const xs = this.nodes.map(p => p.x);
		const ys = this.nodes.map(p => p.y);
		const xMin = Math.min(...xs);
		const xMax = Math.max(...xs);
		const yMin = Math.min(...ys);
		const yMax = Math.max(...ys);
		return { x: xMin, y: yMin, width: xMax-xMin, height: yMax-yMin };
	}

	static fromJSON(data) {
		return new Polygon(data.outlineColor, data.fillColor, data.alpha,
				data.nodes.map(n => ({ x: n.x, y: n.y }))); 
	}

	toJSON() {
		return {
			type: 'polygon', 
			outlineColor: this.outlineColor, fillColor: this.fillColor, alpha: this.alpha,
			nodes: this.nodes.map(n => ({ x: n.x, y: n.y })),
		};
	}

}
