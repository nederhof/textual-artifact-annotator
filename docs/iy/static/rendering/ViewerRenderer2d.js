import { STROKE_WIDTH, THIN_STROKE_WIDTH, DASH } from '../constants.js';

export class ViewerRenderer2d {

	constructor(viewer) {
		this.viewer = viewer;
		this.canvas = viewer.canvas;
		this.ctx = this.canvas.getContext('2d');
	}

	resize() {
		const rect = this.canvas.getBoundingClientRect();
		this.canvas.width = rect.width;
		this.canvas.height = rect.height;
	}

	render() {
		const zoom = this.viewer.view.zoom;
		this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
		this.ctx.save();
		this.ctx.translate(this.viewer.view.offsetX, this.viewer.view.offsetY);
		this.ctx.scale(zoom, zoom);
		if (this.viewer.image) {
			this.ctx.drawImage(this.viewer.image, 0, 0);
		}
		this.renderAnnotations();
		this.ctx.restore();
	}

	renderAnnotations() {
		const zoom = this.viewer.view.zoom;
		const dash = [DASH[0] / zoom, DASH[1] / zoom];
		for (const [id, shapess] of Object.entries(this.viewer.idToAnnotations ?? {})) {
			const hasFocus = this.viewer.focusedId === id;
			const hover = !hasFocus && this.viewer.hoverId === id;
			this.ctx.lineWidth = hasFocus ? STROKE_WIDTH / zoom : THIN_STROKE_WIDTH / zoom;
			for (const shapes of shapess) {
				for (const shape of shapes) {
					let fillColor, fillAlpha, StrokeColor, strokeAlpha;
					if (hover) {
						fillColor = shape.fillColor || shape.outlineColor;
						fillAlpha = 0.5;
						StrokeColor = null;
						strokeAlpha = 1;
					} else {
						fillColor = hasFocus ? shape.fillColor : null;
						fillAlpha = hasFocus ? shape.Alpha : 1;
						StrokeColor = shape.outlineColor;
						strokeAlpha = hasFocus ? 1 : 0.6;
					}
					this.renderShape(shape, fillColor, fillAlpha, StrokeColor, strokeAlpha);
				}
			}
		}
	}

	renderShape(shape, fillColor, fillAlpha, strokeColor, strokeAlpha) {
		switch (shape.type) {
			case 'rectangle':
				this.renderRectangle(shape, fillColor, fillAlpha, strokeColor, strokeAlpha);
				break;
			case 'polygon':
				this.renderPolygon(shape, fillColor, fillAlpha, strokeColor, strokeAlpha);
				break;
			case 'bezierPath':
				this.renderBezierPath(shape, fillColor, fillAlpha, strokeColor, strokeAlpha);
				break;
		}
	}

	renderRectangle(rectangle, fillColor, fillAlpha, strokeColor, strokeAlpha) {
		this.ctx.save();
		if (fillColor) {
			this.ctx.globalAlpha = fillAlpha;
			this.ctx.fillStyle = fillColor;
			this.ctx.fillRect(rectangle.x, rectangle.y, rectangle.width, rectangle.height);
		}
		if (strokeColor) {
			this.ctx.globalAlpha = strokeAlpha;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.strokeRect(rectangle.x, rectangle.y, rectangle.width, rectangle.height);
		}
		this.ctx.restore();
	}

	renderPolygon(polygon, fillColor, fillAlpha, strokeColor, strokeAlpha) {
		this.ctx.save();
		this.ctx.beginPath();
		const first = polygon.nodes[0];
		this.ctx.moveTo(first.x, first.y);
		for (let i = 1; i < polygon.nodes.length; i++) {
			const prev = polygon.nodes[i - 1];
			const node = polygon.nodes[i];
			this.ctx.lineTo(node.x, node.y);
		}
		this.ctx.closePath();
		if (fillColor) {
			this.ctx.globalAlpha = fillAlpha;
			this.ctx.fillStyle = fillColor;
			this.ctx.fill();
		}
		if (strokeColor) {
			this.ctx.globalAlpha = strokeAlpha;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.stroke();
		}
		this.ctx.restore();
	}

	renderBezierPath(path, fillColor, fillAlpha, strokeColor, strokeAlpha) {
		this.ctx.save();
		this.ctx.beginPath();
		const first = path.nodes[0];
		this.ctx.moveTo(first.x, first.y);
		for (let i = 0; i < path.nodes.length; i++) {
			const prev = path.nodes[i];
			const node = path.nodes[(i+1) % path.nodes.length];
			this.ctx.bezierCurveTo(
				prev.outHandleX, prev.outHandleY,
				node.inHandleX, node.inHandleY,
				node.x, node.y);
		}
		this.ctx.closePath();
		if (fillColor) {
			this.ctx.globalAlpha = fillAlpha;
			this.ctx.fillStyle = fillColor;
			this.ctx.fill();
		}
		if (strokeColor) {
			this.ctx.globalAlpha = strokeAlpha;
			this.ctx.strokeStyle = strokeColor;
			this.ctx.stroke();
		}
		this.ctx.restore();
	}

}
