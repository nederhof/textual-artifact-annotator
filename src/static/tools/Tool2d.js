import { DRAG_DISTANCE } from "../constants.js";
import { distance } from "../model/utils.js";
import { eventToScreen } from "./utils.js";

export class Tool2d {

	constructor(editor, name) {
		this.editor = editor;
		this.name = name;

		this.dragging = false;
		this.hasDragged = false;
		this.startScreen = { x: 0, y: 0 };
		this.startWorld = { x: 0, y: 0 };
	}

	onActivate() {
		this.dragging = false;
		this.editor.render();
	}

	onDeactivate() {
		this.dragging = false;
	}

	onPointerDown(event) {}

	onPointerMove(event) {}

	onPointerUp(event) {
		this.dragging = false;
	}

	onPointerCancel() {
		this.dragging = false;
	}

	rememberScreen(event) {
		this.startScreen = eventToScreen(event);
		this.startWorld = this.worldPointRound(this.startScreen);
		this.dragging = true;
	}
 
	worldPointEvent(event) {
		return this.worldPointRound(eventToScreen(event));
	}

	worldPointRound(screen) {
		return this.editor.screenToWorldRound(screen);
	}

	worldPointGuidance(screen) {
		return this.editor.screenToWorldGuidance(screen);
	}

	screenPoint(world) {
		return this.editor.worldToScreen(world);
	}

	isDrag(event) {
		return distance(this.startScreen, eventToScreen(event)) >= DRAG_DISTANCE;
	}

	getTools() {
		const allTools = [
			{
				key: 'v',
				action: 'View'
			},
			{
				key: '.',
				action: 'Pointer'
			},
			{
				key: 'r',
				action: 'Rectangle'
			},
			{
				key: 'y',
				action: 'Polygon'
			},
			{
				key: 'c',
				action: 'Corner'
			},
			{
				key: 's',
				action: 'Smooth'
			},
			{
				key: 'o',
				action: 'Color'
			},
		];
		return allTools.filter(t => t.action.toLowerCase() != this.name);
	}

	getHints() {
		return [
			...this.getTools(),
			{ key: 'n', action: 'Next' },
			{ key: 'p', action: 'Previous' }, 
			{ key: 'Wheel', action: 'Zoom' },
			{ key: 'Space+Drag', action: 'Pan' }, 
			{ key: 'Ctrl+z', action: 'Undo' },
			{ key: 'Ctrl+y', action: 'Redo' }, 
			{ key: 'Escape', action: 'Cancel new shape' },
			{ key: 'h', action: 'Help' }, 
		];
	}

}
