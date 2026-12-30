import { Editor2d } from './Editor2d.js';
import { ToolManager } from './ToolManager.js';
import { EditorRenderer2d } from './rendering/EditorRenderer2d.js';

import { ColorOptionPanel } from './panels/ColorOptionPanel.js';

import { ViewTool2d } from './tools/ViewTool2d.js';
import { PointerTool2d } from './tools/PointerTool2d.js';
import { RectangleTool2d } from './tools/RectangleTool2d.js';
import { PolygonTool2d } from './tools/PolygonTool2d.js';
import { CornerTool2d } from './tools/CornerTool2d.js';
import { SmoothTool2d } from './tools/SmoothTool2d.js';
import { ColorTool2d } from './tools/ColorTool2d.js';

import { EditorApp } from './EditorApp.js';

export class EditorApp2d extends EditorApp {

	constructor() {
		super();
		this.spacePressed = false;
		this.panActive = false;
		this.panLastX = 0;
		this.panLastY = 0;
	}

	createEditor() {
		this.editor = new Editor2d();
	}

	createPanels() {
		this.editor.colorOptionPanel = new ColorOptionPanel(this.editor);
	}

	createTools() {
		this.toolManager = new ToolManager();
		this.toolManager.register(new ViewTool2d(this.editor));
		this.toolManager.register(new PointerTool2d(this.editor));
		this.toolManager.register(new RectangleTool2d(this.editor));
		this.toolManager.register(new PolygonTool2d(this.editor));
		this.toolManager.register(new CornerTool2d(this.editor));
		this.toolManager.register(new SmoothTool2d(this.editor));
		this.toolManager.register(new ColorTool2d(this.editor));
		this.editor.toolManager = this.toolManager;
	}

	createRenderer() {
		this.editor.canvas = document.getElementById('canvas');
		this.editor.renderer = new EditorRenderer2d(this.editor);
		this.editor.renderer.resize();
		window.addEventListener('resize', () => {
				this.editor.renderer.resize();
			}
		);
	}

	wireCanvas() {
		this.editor.canvas.addEventListener('pointerdown', event => {
			this.editor.canvas.setPointerCapture(event.pointerId);
			if (this.spacePressed) {
				this.panActive = true;
				this.panLastX = event.clientX;
				this.panLastY = event.clientY;
			} else {
				this.toolManager.handlePointerDown(event);
			}
		});
		this.editor.canvas.addEventListener('pointermove', event => {
			if (this.panActive) {
				const dx = event.clientX - this.panLastX;
				const dy = event.clientY - this.panLastY;
				this.editor.view.offsetX += dx;
				this.editor.view.offsetY += dy;
				this.editor.clampView();
				this.panLastX = event.clientX;
				this.panLastY = event.clientY;
				this.editor.render();
			} else {
				this.toolManager.handlePointerMove(event);
			}
		});
		this.editor.canvas.addEventListener('pointerup', event => {
			if (this.panActive) {
				this.panActive = false;
			} else {
				this.toolManager.handlePointerUp(event);
			}
		});
		this.editor.canvas.addEventListener('pointercancel', event => {
			this.panActive = false;
			this.toolManager.handlePointerCancel(event);
		});
		this.editor.canvas.addEventListener('lostpointercapture', event => {
			this.panActive = false;
			this.toolManager.handlePointerCancel(event);
		});
		this.editor.canvas.addEventListener('wheel', event => {
			event.preventDefault();
			this.editor.handleZoom(event);
		}, { passive: false });
	}

	wireKeyboard() {
		document.addEventListener('keydown', event => {
			if (event.repeat) return;
			if (event.code === 'Space') {
				event.preventDefault();
				this.spacePressed = true;
			} else {
				super.keyboardDown(event);
			}
		});
		document.addEventListener('keyup', event => {
			if (event.code === 'Space') {
				this.spacePressed = false;
			} else {
				super.keyboardUp(event);
			}
		});
		window.addEventListener('blur', () => {
			this.spacePressed = false;
			super.keyboardBlur();
		});
	}

}
