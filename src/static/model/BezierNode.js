export class BezierNode {

	constructor(x, y, type, inHandleX, inHandleY, outHandleX, outHandleY) {
		this.x = x;
		this.y = y;
		this.type = type;
		this.inHandleX = inHandleX;
		this.inHandleY = inHandleY;
		this.outHandleX = outHandleX;
		this.outHandleY = outHandleY;
	}

	static fromPoint(p, type) {
		const x = Math.round(p.x);
		const y = Math.round(p.y);
		return new BezierNode(x, y, type, x, y, x, y);
	}

	static fromJSON(data) {
		return new BezierNode(
			data.x, data.y, data.type,
			data.inHandleX, data.inHandleY,
			data.outHandleX, data.outHandleY
		);
	}

	toJSON() {
		return {
			x: this.x, y: this.y, type: this.type,
			inHandleX: this.inHandleX, inHandleY: this.inHandleY,
			outHandleX: this.outHandleX, outHandleY: this.outHandleY,
		};
	}

}
