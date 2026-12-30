import { EXTEND_DISTANCE } from '../constants.js';
import { distance, projectPointOnSegment } from '../model/utils.js';
import { Polygon } from '../model/Polygon.js';
import { eventToScreen, select_near } from './utils.js';
import { Tool2d } from './Tool2d.js';

export class PolygonTool2d extends Tool2d {

	constructor(editor) {
		super(editor, 'polygon');
	}

	onActivate() {
		if (this.editor.activeNode)
			this.editor.activeNode.polygon();
		super.onActivate();
	}

	onPointerMove(event) {
		this.editor.findGuidance(eventToScreen(event));
	}

	onPointerDown(event) {
		const screen = eventToScreen(event);
		const p = this.worldPointGuidance(screen);
		if (this.editor.previewPolygon) {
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
		} else if (!this.insertPath(p)) {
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
		this.editor.previewPolygon = new Polygon(
				this.editor.defaults.outlineColor, this.editor.defaults.fillColor, 
				this.editor.defaults.alpha, [p]);
		this.editor.previewBezier = null;
	}

	extendPath(p) {
		this.editor.pushUndoState();
		const path = this.editor.previewPolygon;
		path.addNode(p);
	}

	finalizePath() {
		const path = this.editor.previewPolygon;
		this.editor.addShape(path);
		this.editor.previewPolygon = null;
	}

	insertPath(p) {
		const distanceBound = EXTEND_DISTANCE / this.editor.view.zoom;
		for (const shape of this.editor.idToShapes.get(this.editor.selectedId)) {
			if (shape.type === 'polygon') {
				const nodes = shape.nodes;
				for (let i = 0; i < nodes.length; i++) {
					const j = (i+1) % nodes.length;
					const hit = projectPointOnSegment(p, nodes[i], nodes[j]);
					if (hit.distance <= distanceBound &&
						distance(p, nodes[i]) > hit.distance &&
						distance(p, nodes[j]) > hit.distance) {
						this.editor.insertPolygonNode(shape, j, hit.point);
						return true;
					}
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
