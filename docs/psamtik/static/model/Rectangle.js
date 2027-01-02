import { MIN_RECTANGLE_SIZE } from '../constants.js';
import { Shape } from './Shape.js';
import { Polygon } from './Polygon.js';

export class Rectangle extends Shape {

	constructor(outlineColor, fillColor, alpha, x, y, width, height) {
		super('rectangle', outlineColor, fillColor, alpha);
		this.x = x;
		this.y = y;
		this.width = width;
		this.height = height;
		this.normalize();
	}

	static TOP_LEFT = 0;
	static TOP_RIGHT = 1;
	static BOTTOM_RIGHT = 2;
	static BOTTOM_LEFT = 3;

	normalize() {
		if (this.width < 0) {
			this.x += this.width;
			this.width = -this.width;
		}
		if (this.height < 0) {
			this.y += this.height;
			this.height = -this.height;
		}
	}

	static fromCorners(p1, p2, outlineColor, fillColor, alpha) {
		return new Rectangle(outlineColor, fillColor, alpha,
			Math.min(p1.x, p2.x), Math.min(p1.y, p2.y),
			Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y));
	}

	static otherCorners(p1, p2) {
		if (p1.x == p2.x || p1.y == p2.y)
			return [null, null];
		else
			return [{ x: p1.x, y: p2.y }, { x: p2.x, y: p1.y }]
	}

	getIndexedNodes() {
		return [
			[Rectangle.TOP_LEFT, { x: this.x, y: this.y }],
			[Rectangle.TOP_RIGHT, { x: this.x + this.width, y: this.y }],
			[Rectangle.BOTTOM_RIGHT, { x: this.x + this.width, y: this.y + this.height }],
			[Rectangle.BOTTOM_LEFT, { x: this.x, y: this.y + this.height }],
		];
	}

	getNodes() {
		return this.getIndexedNodes().map(([_, node]) => node);
	}

	toPolygon() {
		return new Polygon(this.outlineColor, this.fillColor, this.alpha, this.getNodes());
	}

	toBezierPath() {
		return this.toPolygon().toBezierPath();
	}

	remove(index) {
		return this.toPolygon().remove(index);
	}

	canAdjust(index, p) {
		if (index === Rectangle.TOP_LEFT || index === Rectangle.BOTTOM_LEFT) {
			if (p.x > this.x && this.x + this.width - p.x < MIN_RECTANGLE_SIZE) return false;
		} else {
			if (p.x < this.x + this.width && p.x - this.x < MIN_RECTANGLE_SIZE) return false;
		}
		if (index === Rectangle.TOP_LEFT || index === Rectangle.TOP_RIGHT) {
			if (p.y > this.y && this.y + this.height - p.y < MIN_RECTANGLE_SIZE) return false;
		} else {
			if (p.y < this.y + this.height && p.y - this.y < MIN_RECTANGLE_SIZE) return false;
		}
		return true;
	}

	adjust(index, p) {
		if (index === Rectangle.TOP_LEFT || index === Rectangle.BOTTOM_LEFT) {
			this.width = this.x + this.width - p.x;
			this.x = p.x;
		} else {
			this.width = p.x - this.x;
		}
		if (index === Rectangle.TOP_LEFT || index === Rectangle.TOP_RIGHT) {
			this.height = this.y + this.height - p.y;
			this.y = p.y;
		} else {
			this.height = p.y - this.y;
		}
	}

	contains(p) {
		return this.x <= p.x && p.x <= this.x + this.width && 
				this.y <= p.y && p.y <= this.y + this.height;
	}

	area() {
		return Math.abs(this.width * this.height);
	}

	getBounds() {
		return this;
	}

	static fromJSON(data) {
		return new Rectangle(data.outlineColor, data.fillColor, data.alpha,
				data.x, data.y, data.width, data.height);
	}

	toJSON() {
		return {
			type: 'rectangle', 
			outlineColor: this.outlineColor, fillColor: this.fillColor, alpha: this.alpha,
			x: this.x, y: this.y, width: this.width, height: this.height,
		};
	}

}
