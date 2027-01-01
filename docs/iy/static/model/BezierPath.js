import { updateCornerBezier, updateSmoothBezier, splitBezier } from './utils.js';
import { Shape } from './Shape.js';
import { Polygon } from './Polygon.js';
import { BezierNode } from './BezierNode.js';

export class BezierPath extends Shape {

	constructor(outlineColor, fillColor, alpha, nodes) {
		super('bezierPath', outlineColor, fillColor, alpha);
		this.nodes = nodes;
	}

	addNode(node) {
		this.nodes.push(node);
	}

	insertNode(index, fraction, type) {
		const pre = this.nodes[(index-1+this.nodes.length) % this.nodes.length];
		const cur = this.nodes[index];
		const points = [pre, { x: pre.outHandleX, y: pre.outHandleY }, 
			{ x: cur.inHandleX, y: cur.inHandleY }, cur]
		const [path1, path2] = splitBezier(points, fraction);
		pre.outHandleX = Math.round(path1[1].x);
		pre.outHandleY = Math.round(path1[1].y);
		const node = new BezierNode(
			Math.round(path2[0].x), Math.round(path2[0].y), type, 
			Math.round(path1[2].x), Math.round(path1[2].y), 
			Math.round(path2[1].x), Math.round(path2[1].y));
		this.nodes.splice(index, 0, node);
		cur.inHandleX = Math.round(path2[2].x);
		cur.inHandleY = Math.round(path2[2].y);
	}

	changeType(index, type) {
		this.nodes[index].type = type;
		this.updateAt(index);
	}

	getIndexedNodes() {
		return [...this.nodes.entries()];
	}

	getNodes() {
		return this.nodes;
	}

	toPolygon() {
		const nodes = this.nodes.map(n => ({ x: n.x, y: n.y }));
		return new Polygon(this.outlineColor, this.fillColor, this.alpha, nodes);
	}

	remove(index) {
		if (this.nodes.length > 3) {
			const nodes = this.nodes.filter((_, i) => i !== index);
			return new BezierPath(this.outlineColor, this.fillColor, this.alpha, nodes);
		} else {
			return null;
		}
	}

	canAdjust(index, p) {
		return true;
	}

	adjust(index, p) {
		const node = this.nodes[index];
		const dx = p.x - node.x;
		const dy = p.y - node.y;
		node.x += dx;
		node.y += dy;
		node.inHandleX += dx;
		node.inHandleY += dy;
		node.outHandleX += dx;
		node.outHandleY += dy;
	}

	adjustHandle(index, side, p) {
		const node = this.nodes[index];
		if (node.type === 'smooth') {
			const dx = p.x - node.x;
			const dy = p.y - node.y;
			const len = Math.hypot(dx, dy);
			const opposX = side === 'in' ? node.outHandleX : node.inHandleX;
			const opposY = side === 'in' ? node.outHandleY : node.inHandleY;
			const oppLen = Math.hypot(opposX - node.x, opposY - node.y);
			if (len > 0) {
				const x = Math.round(node.x - dx * oppLen / len);
				const y = Math.round(node.y - dy * oppLen / len);
				if (side === 'in') {
					node.outHandleX = x
					node.outHandleY = y
				} else {
					node.inHandleX = x;
					node.inHandleY = y;
				}
			}
		}
		if (side === 'in') {
			node.inHandleX = p.x;
			node.inHandleY = p.y;
		} else {
			node.outHandleX = p.x;
			node.outHandleY = p.y;
		}
	}

	updateAt(index) {
		const type = this.nodes[index].type;
		const prevIndex = (index-1+this.nodes.length) % this.nodes.length;
		const nextIndex = (index+1) % this.nodes.length;
		if (type === 'smooth')
			updateSmoothBezier(this.nodes[prevIndex], this.nodes[index], this.nodes[nextIndex]);
	}

	area() {
		return this.toPolygon().area();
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
		return new BezierPath(data.outlineColor, data.fillColor, data.alpha,
			data.nodes.map(n => BezierNode.fromJSON(n)));
	}

	toJSON() {
		return {
			type: 'bezierPath', 
			outlineColor: this.outlineColor, fillColor: this.fillColor, alpha: this.alpha,
			nodes: this.nodes.map(n => n.toJSON()),
		};
	}

}
