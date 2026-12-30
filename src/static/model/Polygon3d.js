import { updateBezierEdge } from './utils.js';
import { Shape3d } from './Shape3d.js';
import { BezierNode3d } from './BezierNode3d.js';
import { BezierPath3d } from './BezierPath3d.js';

export class Polygon3d extends Shape3d {

	constructor(outlineColor, fillColor, alpha, view, up, nodes) {
		super('polygon', outlineColor, fillColor, alpha, view, up);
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
		const bezierNodes = this.nodes.map(n => BezierNode3d.fromPoint(n, 'corner'));
		const path = new BezierPath3d(this.outlineColor, this.fillColor, this.alpha, this.view, this.up, bezierNodes);
		return path;
	}

	remove(index) {
		if (this.nodes.length > 3) {
			const nodes = this.nodes.filter((_, i) => i !== index);
			return new Polygon3d(this.outlineColor, this.fillColor, this.alpha, this.view, this.up, nodes);
		} else {
			return null;
		}
	}

	canAdjust(index, p) {
		return true;
	}

	adjust(index, p) {
		this.nodes[index] = { x: p.x, y: p.y, z: p.z };
	}

	area(modelToScreen) {
		const nodes = this.nodes.map(modelToScreen);
		let area = 0;																				 
		for (let i = 0; i < nodes.length; i++) {													 
			const a = nodes[i];																		 
			const b = nodes[(i + 1) % nodes.length];												 
			area += a.x * b.y - b.x * a.y;															 
		}																							 
		return Math.abs(area) / 2;
	}

	getBounds() {
		const xs = this.nodes.map(p => p.x);
		const ys = this.nodes.map(p => p.y);
		const zs = this.nodes.map(p => p.z);
		const xMin = Math.min(...xs);
		const xMax = Math.max(...xs);
		const yMin = Math.min(...ys);
		const yMax = Math.max(...ys);
		const zMin = Math.min(...zs);
		const zMax = Math.max(...zs);
		return { xMin, xMax, yMin, yMax, zMin, zMax };
	}

	static fromJSON(data) {
		return new Polygon3d(data.outlineColor, data.fillColor, data.alpha,
				Shape3d.nodeFromJSON(data.view), Shape3d.nodeFromJSON(data.up),
				data.nodes.map(n => Shape3d.nodeFromJSON(n))); 
	}

	toJSON() {
		return {
			type: 'polygon', 
			outlineColor: this.outlineColor, fillColor: this.fillColor, alpha: this.alpha,
			view: this.nodeToJSON(this.view), up: this.nodeToJSON(this.up),
			nodes: this.nodes.map(n => this.nodeToJSON(n)),
		};
	}

	toFine(maxSegmentLength, modelToScreen, screenToModel) {
		const fineNodes = [];
		for (let i = 0; i < this.nodes.length; i++) {
			const start = this.nodes[i];
			const end = this.nodes[(i+1) % this.nodes.length];
			const count = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z) / maxSegmentLength));
			const a = modelToScreen(start);
			const b = modelToScreen(end);
			fineNodes.push(start);
			for (let j = 1; j < count; j++) {
				const t = j / count;
				const screen = {
					x: a.x + t * (b.x - a.x),
					y: a.y + t * (b.y - a.y)
				};
				const point = screenToModel(screen);
				if (point) {
					fineNodes.push(point);
				}
			}
		}
		return new Polygon3d(this.outlineColor, this.fillColor, this.alpha, this.view, this.up, fineNodes);
	}

}
