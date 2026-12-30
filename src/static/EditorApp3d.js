import { Editor3d } from './Editor3d.js';
import { ToolManager } from './ToolManager.js';
import { EditorRenderer3d } from './rendering/EditorRenderer3d.js';

import { ColorOptionPanel } from './panels/ColorOptionPanel.js';
import { BackgroundPanel } from './panels/BackgroundPanel.js';
import { TiltPanel } from './panels/TiltPanel.js';

import { ViewTool3d } from './tools/ViewTool3d.js';
import { PointerTool3d } from './tools/PointerTool3d.js';
import { RectangleTool3d } from './tools/RectangleTool3d.js';
import { PolygonTool3d } from './tools/PolygonTool3d.js';
import { CornerTool3d } from './tools/CornerTool3d.js';
import { SmoothTool3d } from './tools/SmoothTool3d.js';
import { ColorTool3d } from './tools/ColorTool3d.js';

import { EditorApp } from './EditorApp.js';

export class EditorApp3d extends EditorApp {

	constructor() {
		super();
	}

	createEditor() {
		this.editor = new Editor3d();
	}

	createPanels() {
		this.editor.colorOptionPanel = new ColorOptionPanel(this.editor);
		this.editor.backgroundPanel = new BackgroundPanel(this.editor);
		this.editor.tiltPanel = new TiltPanel(this.editor);
	}

	createTools() {
		this.toolManager = new ToolManager();
		this.toolManager.register(new ViewTool3d(this.editor));
		this.toolManager.register(new PointerTool3d(this.editor));
		this.toolManager.register(new RectangleTool3d(this.editor));
		this.toolManager.register(new PolygonTool3d(this.editor));
		this.toolManager.register(new CornerTool3d(this.editor));
		this.toolManager.register(new SmoothTool3d(this.editor));
		this.toolManager.register(new ColorTool3d(this.editor));
		this.editor.toolManager = this.toolManager;
	}

	createRenderer() {
		this.editor.threeCanvas = document.getElementById('three-canvas');
		this.editor.annotationCanvas = document.getElementById('annotation-canvas');
		this.editor.renderer = new EditorRenderer3d(this.editor);
		this.editor.renderer.resize();
		window.addEventListener('resize', () => {
				this.editor.renderer.resize();
			}
		);
	}

	wireCanvas() {
		this.editor.annotationCanvas.addEventListener('pointerdown', event => {
			this.editor.annotationCanvas.setPointerCapture(event.pointerId);
			this.toolManager.handlePointerDown(event);
		});
		this.editor.annotationCanvas.addEventListener('pointermove', event => {
			this.toolManager.handlePointerMove(event);
		});
		this.editor.annotationCanvas.addEventListener('pointerup', event => {
			this.toolManager.handlePointerUp(event);
		});
		this.editor.annotationCanvas.addEventListener('pointercancel', event => {
			this.toolManager.handlePointerCancel(event);
		});
		this.editor.annotationCanvas.addEventListener('lostpointercapture', event => {
			this.toolManager.handlePointerCancel(event);
		});
		this.editor.annotationCanvas.addEventListener('wheel', event => {
			event.preventDefault();
			this.editor.threeCanvas.dispatchEvent(new WheelEvent('wheel', {
				deltaY: event.deltaY,
				deltaX: event.deltaX,
				deltaMode: event.deltaMode,
				clientX: event.clientX,
				clientY: event.clientY,
				ctrlKey: event.ctrlKey,
				bubbles: true,
				cancelable: true
			}));
		}, { passive: false });
	}

	wireKeyboard() {
		document.addEventListener('keydown', event => {
			if (event.repeat) return;
			if (event.code === 'Space') {
				event.preventDefault();
				this.editor.setMode('navigation');
			} else {
				switch (event.key) {
					case '=':
						this.editor.renderer.resetView();
						break;
					default:
						super.keyboardDown(event);
				}
			}
		});
		document.addEventListener('keyup', event => {
			if (event.code === 'Space') {
				this.editor.setMode('annotation');
			} else {
				super.keyboardUp(event);
			}
		});
		window.addEventListener('blur', () => {
			this.editor.setMode('annotation');
			super.keyboardBlur();
		});
	}

}
