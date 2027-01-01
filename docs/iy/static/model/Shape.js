export class Shape {

	constructor(type, outlineColor, fillColor, alpha) {
		this.type = type;
		this.outlineColor = outlineColor;
		this.fillColor = fillColor;
		this.alpha = alpha;
	}

	center() {
		const bounds = this.getBounds();
		return { x: bounds.x + bounds.width/2, y: bounds.y + bounds.height/2 };
	}

}
