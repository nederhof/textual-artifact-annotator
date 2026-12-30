import { updateBezierEdge } from '../model/utils.js';
import { BezierNode } from '../model/BezierNode.js';
import { BezierPath } from '../model/BezierPath.js';
import { Tool2d } from './Tool2d.js';
import { eventToScreen, select_near, pointNearBezier } from './utils.js';

export class NodeTool2d extends Tool2d {

	constructor(editor, name) {
		super(editor, name);
	}

	onActivate() {
		if (this.editor.activeNode) {
			if (this.name === 'smooth') {
				this.editor.activeNode.smooth();
			} else {
				this.editor.activeNode.corner();
			}
		} 
		super.onActivate();
	}

	onPointerMove(event) {
		this.editor.findGuidance(eventToScreen(event));
	}

	onPointerDown(event) {
		const screen = eventToScreen(event);
		const p = this.worldPointGuidance(screen);
		if (this.editor.previewBezier) {
			const nodes = this.editor.previewBezier.nodes;
			for (let i = 0; i < nodes.length; i++) {
				if (select_near(this.screenPoint(nodes[i]), screen)) {
					if (nodes.length > 2 && i === 0) {
						this.finalizePath();
						this.editor.render();
					}
					return;
				}
			}
			this.extendPath(p);
		} else {
			if (!this.insertPath(p)) {
				this.initiatePath(p);
			}
		}
		this.editor.render();
	}

	onPointerCancel() {
		this.editor.render();
	}

	initiatePath(p) {
		this.editor.setActiveNode(null);
		this.editor.pushUndoState();
		this.editor.previewBezier = new BezierPath(
			this.editor.defaults.outlineColor, this.editor.defaults.fillColor, this.editor.defaults.alpha,
			[BezierNode.fromPoint(p, this.name)]); 
		this.editor.previewPolygon = null;
	}

	extendPath(p) {
		this.editor.pushUndoState();
		const path = this.editor.previewBezier;
		path.addNode(BezierNode.fromPoint(p, this.name));
		const nodes = path.nodes;
		const len = nodes.length;
		updateBezierEdge(nodes[len-2], nodes[len-1]);
		if (len > 2 && nodes[len-2].type === 'smooth') {
			path.updateAt(len-2);
		}
	}

	finalizePath() {
		const path = this.editor.previewBezier;
		const nodes = path.nodes;
		const len = nodes.length;
		updateBezierEdge(nodes[len-1], nodes[0]);
		if (nodes[len-1].type === 'smooth') {
			path.updateAt(len-1);
		}
		if (nodes[0].type === 'smooth') {
			path.updateAt(0);
		}
		this.editor.addShape(path);
		this.editor.previewBezier = null;
	}

	insertPath(p) {
		for (const shape of this.editor.idToShapes.get(this.editor.selectedId)) {
			if (shape.type === 'bezierPath') {
				const nodes = shape.nodes;
				for (let i = 0; i < nodes.length; i++) {
					const j = (i+1) % nodes.length;
					const [hit, fraction] = this.pointNearBezier(nodes[i], nodes[j], p);
					if (hit) {
						this.editor.insertBezierNode(shape, j, fraction, this.name);
						return true;
					}
				}
			}
		}
		return false;
	}

	pointNearBezier(p0, p3, p) {
		const p1 = { x: p0.outHandleX, y: p0.outHandleY };
		const p2 = { x: p3.inHandleX, y: p3.inHandleY };
		return pointNearBezier(p0, p1, p2, p3, p, this.editor.view.zoom);
	}

	getHints() {
		return [
			{ key: 'Shift', action: 'Display all' },
			...super.getHints()
		];
	}

}
