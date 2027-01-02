export class BezierNode3d {

	constructor(x, y, z, type, inHandleX, inHandleY, outHandleX, outHandleY) {
		this.x = x;
		this.y = y;
		this.z = z;
		this.type = type;
		this.inHandleX = inHandleX;
		this.inHandleY = inHandleY;
		this.outHandleX = outHandleX;
		this.outHandleY = outHandleY;
	}

	static fromPoint(p, type) {
		const x = p.x;
		const y = p.y;
		const z = p.z;
		return new BezierNode3d(x, y, z, type, 1 / 3, 0, 1 / 3, 0);
	}

	static fromJSON(data) {
		return new BezierNode3d(
			data.x, data.y, data.z, data.type,
			data.inHandleX, data.inHandleY,
			data.outHandleX, data.outHandleY
		);
	}

	toJSON() {
		return {
			x: this.x, y: this.y, z: this.z, type: this.type,
			inHandleX: this.inHandleX, inHandleY: this.inHandleY,
			outHandleX: this.outHandleX, outHandleY: this.outHandleY,
		};
	}

}
