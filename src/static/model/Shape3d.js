export class Shape3d {

	constructor(type, outlineColor, fillColor, alpha, view, up) {
		this.type = type;
		this.outlineColor = outlineColor;
		this.fillColor = fillColor;
		this.alpha = alpha;
		this.view = view;
		this.up = up;
	}

	center() {
		const bounds = this.getBounds();
		return { x: (bounds.xMin + bounds.xMax)/2, y: (bounds.yMin + bounds.yMax)/2, z: (bounds.zMin + bounds.zMax)/2 };
	}

	static nodeFromJSON(n) {
		return { x: n.x, y: n.y, z: n.z };
	}

	nodeToJSON(n) {
		return { x: n.x, y: n.y, z: n.z };
	}

}
