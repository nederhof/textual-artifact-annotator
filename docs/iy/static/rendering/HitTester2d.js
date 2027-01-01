export class HitTester2d {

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
					const path = this.createPath(shape);
					if (this.ctx.isPointInPath(path, p.x, p.y)) {
						const area = shape.area();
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
			case 'rectangle':
				path.rect(shape.x, shape.y, shape.width, shape.height);
				break;
			case 'polygon': {
				const nodes = shape.nodes;
				path.moveTo(nodes[0].x, nodes[0].y);
				for (let i = 1; i < nodes.length; i++)
					path.lineTo(nodes[i].x, nodes[i].y);
				path.closePath();
				break;
			}
			case 'bezierPath': {
				const nodes = shape.nodes;
				path.moveTo(nodes[0].x, nodes[0].y);
				for (let i = 0; i < nodes.length; i++) {
					const prev = nodes[i];
					const node = nodes[(i + 1) % nodes.length];
					path.bezierCurveTo(
						prev.outHandleX, prev.outHandleY,
						node.inHandleX, node.inHandleY,
						node.x, node.y
					);
				}
				path.closePath();
				break;
			}
		}
		return path;
	}

}
