import { EXTEND_DISTANCE } from '../constants.js';
import { distance, projectPointOnSegment } from '../model/utils.js';
import { Polygon3d } from '../model/Polygon3d.js';
import { select_near } from './utils.js';
import { Tool3d } from './Tool3d.js';

export class PolygonTool3d extends Tool3d {

	constructor(editor) {
		super(editor, 'polygon');
	}

	onActivate() {
		if (this.editor.activeNode)
			this.editor.activeNode.polygon();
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
		} else if (this.editor.previewPolygon) {
			const nodes = this.editor.previewPolygon.nodes;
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
		} else if (!this.insertPath(screen)) {
			this.initiatePath(p);
		}
		this.editor.render();
	}

	onPointerCancel() {
		this.editor.render();
	}

	initiatePath(p) {
		this.editor.setActiveNode(null);
		this.editor.pushUndoState();
		this.editor.previewPolygon = new Polygon3d(
				this.editor.defaults.outlineColor, this.editor.defaults.fillColor, this.editor.defaults.alpha, 
				this.editor.renderer.modelViewDirection(), this.editor.renderer.modelUpDirection(),
				[p]);
		this.editor.previewBezier = null;
	}

	extendPath(p) {
		this.editor.pushUndoState();
		const path = this.editor.previewPolygon;
		path.addNode(p);
		path.view = this.editor.renderer.modelViewDirection();
		path.up = this.editor.renderer.modelUpDirection();
	}

	finalizePath() {
		const path = this.editor.previewPolygon;
		this.editor.addShape(path);
		this.editor.previewPolygon = null;
	}

	insertPath(p) {
		const distanceBound = 5;
		for (const shape of this.editor.idToShapes.get(this.editor.selectedId)) {
			if (shape.type === 'polygon') {
				const nodes = shape.nodes;
				const screenNodes = nodes.map(n => this.screenPoint(n));
				for (let i = 0; i < screenNodes.length; i++) {
					const j = (i+1) % screenNodes.length;
					const hit = projectPointOnSegment(p, screenNodes[i], screenNodes[j]);
					if (hit.distance <= distanceBound &&
							distance(p, screenNodes[i]) > hit.distance &&
							distance(p, screenNodes[j]) > hit.distance &&
							this.editor.insertPolygonNode(shape, j, hit.point))
						return true;
				}
			}
		}
		return false;
	}

	getHints() {
		return [
			{ key: 'Click', action: 'Add node' },
			{ key: 'Shift', action: 'Display all' },
			...super.getHints()
		];
	}

}
