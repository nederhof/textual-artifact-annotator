import { updateBezierEdge3d } from '../model/utils.js';
import { BezierNode3d } from '../model/BezierNode3d.js';
import { BezierPath3d } from '../model/BezierPath3d.js';
import { Tool3d } from './Tool3d.js';
import { decodeHandle } from '../model/utils.js';
import { select_near, pointNearBezier } from './utils.js';

export class NodeTool3d extends Tool3d {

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
		this.editor.findGuidance(this.eventToScreen(event));
	}

	onPointerDown(event) {
		const screen = this.eventToScreen(event);
		const p = this.modelPointGuidance(screen);
		if (!p) {
			return;
		} else if (this.editor.previewBezier) {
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
			if (!this.insertPath(screen)) {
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
		this.editor.previewBezier = new BezierPath3d(
			this.editor.defaults.outlineColor, this.editor.defaults.fillColor, this.editor.defaults.alpha,
			this.editor.renderer.modelViewDirection(), this.editor.renderer.modelUpDirection(),
			[BezierNode3d.fromPoint(p, this.name)]); 
		this.editor.previewPolygon = null;
	}

	extendPath(p) {
		this.editor.pushUndoState();
		const path = this.editor.previewBezier;
		path.addNode(BezierNode3d.fromPoint(p, this.name));
		path.view = this.editor.renderer.modelViewDirection();
		path.up = this.editor.renderer.modelUpDirection();
		const nodes = path.nodes;
		const len = nodes.length;
		updateBezierEdge3d(nodes[len-2], nodes[len-1]);
		if (len > 2 && nodes[len-2].type === 'smooth') {
			path.updateAt(len-2, n => this.screenPoint(n));
		}
	}

	finalizePath() {
		const path = this.editor.previewBezier;
		const nodes = path.nodes;
		const len = nodes.length;
		updateBezierEdge3d(nodes[len-1], nodes[0]);
		if (nodes[len-1].type === 'smooth') {
			path.updateAt(len-1, n => this.screenPoint(n));
		}
		if (nodes[0].type === 'smooth') {
			path.updateAt(0, n => this.screenPoint(n));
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
					if (hit && this.editor.insertBezierNode(shape, j, fraction, this.name))
						return true;
/*
						// TODO
						const hitModel = this.modelPoint(hit);
						if (hitModel) {
							const newNode = BezierNode3d.fromPoint(hitModel, this.name);
							return true;
						}
*/
				
				}
			}
		}
		return false;
	}

	pointNearBezier(m0, m3, p) {
		const p0 = this.screenPoint(m0);
		const p3 = this.screenPoint(m3);
		const p1 = decodeHandle(p0, p3, { x: m0.outHandleX, y: m0.outHandleY });
		const p2 = decodeHandle(p3, p0, { x: m3.inHandleX, y: m3.inHandleY });
		return pointNearBezier(p0, p1, p2, p3, p, 1);
	}

	getHints() {
		return [
			{ key: 'Shift', action: 'Display all' },
			...super.getHints()
		];
	}

}
