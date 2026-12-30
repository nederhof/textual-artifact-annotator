import { decodeHandle } from '../model/utils.js';
import { Polygon } from '../model/Polygon.js';

export class HitTester3d {

	constructor(viewer) {
		this.viewer = viewer;
		this.ctx = document.createElement('canvas').getContext('2d');
	}

	test(p) {
		const viewer = this.viewer;
		let bestId = null;
		let bestArea = Infinity;
		for (const [id, shapess] of Object.entries(viewer.idToAnnotations ?? {})) {
			for (const shapes of shapess) {
				for (const shape of shapes) {
					const [path, area] = this.createPath(shape);
					if (path && this.ctx.isPointInPath(path, p.x, p.y)) {
						if (area < bestArea) {
							bestArea = area;
							bestId = id;
						}
					}
				}
			}
		}
		return bestId;
	}

	createPath(shape) {
		const path = new Path2D();
		switch (shape.type) {
			case 'polygon': {
				const screenNodes = shape.nodes.map(n => this.viewer.modelToScreen(n));
				path.moveTo(screenNodes[0].x, screenNodes[0].y);
				for (let i = 1; i < screenNodes.length; i++)
					path.lineTo(screenNodes[i].x, screenNodes[i].y);
				path.closePath();
				const poly2d = new Polygon(null, null, null, screenNodes);
				const area = poly2d.area();
				return [path, area];
			}
			case 'bezierPath': {
				const nodes = shape.nodes;
				const screenNodes = nodes.map(n => this.viewer.modelToScreen(n));
				path.moveTo(screenNodes[0].x, screenNodes[0].y);
				for (let i = 0; i < nodes.length; i++) {
					const prev = nodes[i];
					const node = nodes[(i + 1) % nodes.length];
					const prevScreen = screenNodes[i];
					const nodeScreen = screenNodes[(i+1) % screenNodes.length];
					const outHandle = decodeHandle(prevScreen, nodeScreen, { x: prev.outHandleX, y: prev.outHandleY });
					const inHandle = decodeHandle(nodeScreen, prevScreen, { x: node.inHandleX, y: node.inHandleY });
					path.bezierCurveTo(
						outHandle.x, outHandle.y,															
						inHandle.x, inHandle.y,
						nodeScreen.x, nodeScreen.y);
				}
				path.closePath();
				const poly2d = new Polygon(null, null, null, screenNodes);
				const area = poly2d.area();
				return [path, area];
			}
		}
		return [null, null];
	}

}
