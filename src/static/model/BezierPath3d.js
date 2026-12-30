import { updateCornerBezier3d, updateSmoothBezier3d, encodeHandle, decodeHandle, splitBezier } from './utils.js';
import { Shape3d } from './Shape3d.js';
import { Polygon3d } from './Polygon3d.js';
import { BezierNode3d } from './BezierNode3d.js';

export class BezierPath3d extends Shape3d {

	constructor(outlineColor, fillColor, alpha, view, up, nodes) {
		super('bezierPath', outlineColor, fillColor, alpha, view, up);
		this.nodes = nodes;
	}

	addNode(node) {
		this.nodes.push(node);
	}

	prepareInsertNode(index, fraction, modelToScreen) {
		const pre = this.nodes[(index-1+this.nodes.length) % this.nodes.length];
		const cur = this.nodes[index];
		const preScreen = modelToScreen(pre);
		const curScreen = modelToScreen(cur);
		const preHandle = decodeHandle(preScreen, curScreen, { x: pre.outHandleX, y: pre.outHandleY });
		const curHandle = decodeHandle(curScreen, preScreen, { x: cur.inHandleX, y: cur.inHandleY });
		const points = [preScreen, preHandle, curHandle, curScreen];
		return [pre, cur, splitBezier(points, fraction)];
	}

	completeInsertNode(index, newNode, type, pre, cur, path1, path2) {
		const preHandle = encodeHandle(path1[0], path1[3], path1[1]);
		pre.outHandleX = preHandle.x;
		pre.outHandleY = preHandle.y;
		const inHandle = encodeHandle(path1[3], path1[0], path1[2]);
		const outHandle = encodeHandle(path2[0], path2[3], path2[1]);
		const node = new BezierNode3d(newNode.x, newNode.y, newNode.z, type,
			inHandle.x, inHandle.y, outHandle.x, outHandle.y);
		this.nodes.splice(index, 0, node);
		const curHandle = encodeHandle(path2[3], path2[0], path2[2]);
		cur.inHandleX = curHandle.x;
		cur.inHandleY = curHandle.y;
	}

	changeType(index, type, modelToScreen) {
		this.nodes[index].type = type;
		this.updateAt(index, modelToScreen);
	}

	getIndexedNodes() {
		return [...this.nodes.entries()];
	}

	getNodes() {
		return this.nodes;
	}

	toPolygon() {
		const nodes = this.nodes.map(n => ({ x: n.x, y: n.y, z: n.z }));
		return new Polygon3d(this.outlineColor, this.fillColor, this.alpha, this.view, this.up, nodes);
	}

	remove(index) {
		if (this.nodes.length > 3) {
			const nodes = this.nodes.filter((_, i) => i !== index);
			return new BezierPath3d(this.outlineColor, this.fillColor, this.alpha, this.view, this.up, nodes);
		} else {
			return null;
		}
	}

	canAdjust(index, p) {
		return true;
	}

	adjust(index, p) {
		const node = this.nodes[index];
		node.x = p.x
		node.y = p.y
		node.z = p.z
	}

	adjustHandle(index, side, p, modelToScreen) {
		const n = this.nodes.length;
		const otherIndex = side === 'in' ? (index-1+n) % n : (index+1) % n;
		const node = this.nodes[index];
		const otherNode = this.nodes[otherIndex];
		const nodeScreen = modelToScreen(node);
		const otherScreen = modelToScreen(otherNode);
		if (node.type === 'smooth') {
			const oppositeIndex = side === 'in' ? (index+1) % n : (index-1+n) % n;
			const oppositeNode = this.nodes[oppositeIndex];
			const oppositeScreen = modelToScreen(oppositeNode);
			const oppositeHandle = side === 'in'
					? { x: node.outHandleX, y: node.outHandleY }
					: { x: node.inHandleX, y: node.inHandleY };
			const decoded = decodeHandle(nodeScreen, oppositeScreen, oppositeHandle);
			const dx = p.x - nodeScreen.x;
			const dy = p.y - nodeScreen.y;
			const len = Math.hypot(dx, dy);
			const oppLen = Math.hypot(decoded.x - nodeScreen.x, decoded.y - nodeScreen.y);
			if (len > 0) {
				const x = nodeScreen.x - dx * oppLen / len;
				const y = nodeScreen.y - dy * oppLen / len;
				const encoded = encodeHandle(nodeScreen, oppositeScreen, { x: x, y: y });
				if (side === 'in') {
					node.outHandleX = encoded.x
					node.outHandleY = encoded.y
				} else {
					node.inHandleX = encoded.x;
					node.inHandleY = encoded.y;
				}
			}
		}
		const encoded = encodeHandle(nodeScreen, otherScreen, p);
		if (side === 'in') {
			node.inHandleX = encoded.x;
			node.inHandleY = encoded.y;
		} else {
			node.outHandleX = encoded.x;
			node.outHandleY = encoded.y;
		}
	}

	updateAt(index, modelToScreen) {
		const type = this.nodes[index].type;
		const prevIndex = (index-1+this.nodes.length) % this.nodes.length;
		const nextIndex = (index+1) % this.nodes.length;
		if (type === 'smooth')
			updateSmoothBezier3d(this.nodes[prevIndex], this.nodes[index], this.nodes[nextIndex], modelToScreen);
	}

	area(modelToScreen) {
		return this.toPolygon().area(modelToScreen);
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
		return new BezierPath3d(data.outlineColor, data.fillColor, data.alpha,
			Shape3d.nodeFromJSON(data.view), Shape3d.nodeFromJSON(data.up),
			data.nodes.map(n => BezierNode3d.fromJSON(n)));
	}

	toJSON() {
		return {
			type: 'bezierPath', 
			outlineColor: this.outlineColor, fillColor: this.fillColor, alpha: this.alpha,
			view: this.nodeToJSON(this.view), up: this.nodeToJSON(this.up),
			nodes: this.nodes.map(n => n.toJSON()),
		};
	}

	toFine(maxLength, modelToScreen, screenToModel) {
		const segments = [];
		for (let i = 0; i < this.nodes.length; i++) {
			const start = this.nodes[i];
			const end = this.nodes[(i+1) % this.nodes.length];
			const p0 = modelToScreen(start);
			const p3 = modelToScreen(end);
			const p1 = decodeHandle(p0, p3, { x: start.outHandleX, y: start.outHandleY });
			const p2 = decodeHandle(p3, p0, { x: end.inHandleX, y: end.inHandleY });
			segments.push(...this.subdivideEdge([p0, p1, p2, p3], start, end, maxLength, screenToModel));
		}
		const nodes = this.segmentsToNodes(segments);
		return new BezierPath3d(this.outlineColor, this.fillColor, this.alpha, this.view, this.up, nodes);
	}

	subdivideEdge(points, start, end, maxLength, screenToModel) {
		if (Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z) < maxLength)
			return [{ points, start, end }];
		const [left, right] = splitBezier(points);
		const midpoint = left[3];
		const middle = screenToModel(midpoint);
		if (!middle )
			return [{ points, start, end }];
		return [
			...this.subdivideEdge(left, start, middle, maxLength, screenToModel),
			...this.subdivideEdge(right, middle, end, maxLength, screenToModel) ];
	}

	segmentsToNodes(segments) {
		const nodes = segments.map(({ start }) => ({ x: start.x, y: start.y, z: start.z, type: 'smooth' }));
		for (let i = 0; i < segments.length; i++) {
			const [p0, p1, p2, p3] = segments[i].points;
			const next = (i+1) % segments.length;
			const outgoing = encodeHandle(p0, p3, p1);
			const incoming = encodeHandle(p3, p0, p2);
			nodes[i].outHandleX = outgoing.x;
			nodes[i].outHandleY = outgoing.y;
			nodes[next].inHandleX = incoming.x;
			nodes[next].inHandleY = incoming.y;
		}
		return nodes;
	}

}
