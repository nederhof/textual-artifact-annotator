import { TiltPanel } from './panels/TiltPanel.js';
import { Viewer3d } from './Viewer3d.js';
import { ViewerRenderer3d } from './rendering/ViewerRenderer3d.js';
import { HitTester3d } from './rendering/HitTester3d.js';

export class ViewerApp3d {

	constructor() {
		this.viewer = null;

		this.panActive = false;
		this.dragged = false;
		this.panLastX = 0;
		this.panLastY = 0;
		this.dividerDrag = false;
	}

	async start() {
		this.createViewer();
		this.createRenderer();
		this.wireCanvas();
		this.wireDivider();
		this.wireKeyboard();
		await this.viewer.loadContent();
		await this.viewer.loadGraphics();
		this.wireFocusable();
	}

	createViewer() {
		this.viewer = new Viewer3d();
	}

	createRenderer() {
		this.viewer.app = document.getElementById('app');
		this.viewer.threeCanvas = document.getElementById('three-canvas');
		this.viewer.annotationCanvas = document.getElementById('annotation-canvas');
		this.viewer.divider = document.getElementById('divider');
		this.viewer.textPanel = document.getElementById('text-panel');
		this.viewer.renderer = new ViewerRenderer3d(this.viewer);
		this.viewer.renderer.resize();
		this.viewer.hitTester = new HitTester3d(this.viewer);
		
		window.addEventListener('resize', () => {
				this.viewer.renderer.resize();
			}
		);
	}

	wireCanvas() {
		this.viewer.threeCanvas.addEventListener('pointerdown', event => {
			this.panActive = true;
			this.dragged = false;
			this.panLastX = event.clientX;
			this.panLastY = event.clientY;
		});
		this.viewer.threeCanvas.addEventListener('pointermove', event => {
			if (this.panActive) {
				const dx = event.clientX - this.panLastX;
				const dy = event.clientY - this.panLastY;
				this.panLastX = event.clientX;
				this.panLastY = event.clientY;
				if (dx || dy)
					this.dragged = true;
			} else {
				this.viewer.hoverModel(event);
			}
		});
		this.viewer.threeCanvas.addEventListener('pointerup', event => {
			if (!this.dragged)
				this.viewer.clickModel(event);
			this.panActive = false;
		});
		this.viewer.tiltPanel = new TiltPanel(this.viewer);
		const observer = new ResizeObserver(() => {
			this.viewer.renderer.resize();
		});
		observer.observe(this.viewer.threeCanvas);
	}

	wireDivider() {
		this.viewer.divider.addEventListener('pointerdown', event => {
			this.dividerDrag = true;
			this.viewer.divider.setPointerCapture(event.pointerId);
			event.preventDefault();
		});
		this.viewer.divider.addEventListener('pointermove', event => {
			if (this.dividerDrag) {
				const rect = this.viewer.app.getBoundingClientRect();
				const width = rect.right - event.clientX;
				const fraction = width / rect.width;
				const clamped = Math.max(0.2, Math.min(0.8, fraction));
				this.viewer.textPanel.style.flexBasis = `${clamped * 100}%`;
			}
		});
		this.viewer.divider.addEventListener('pointerup', () => {
			this.dividerDrag = false;
		});
		this.viewer.divider.addEventListener('pointercancel', () => {
			this.dividerDrag = false;
		});
		this.viewer.divider.addEventListener('lostpointercapture', () => {
			this.dividerDrag = false;
		});
	}

	wireKeyboard() {
		document.addEventListener('keydown', event => {
			const STEP = 0.1;
			switch (event.key) {
				case '<':		
					this.viewer.zoom(-1);
					event.preventDefault();
					break;
				case '>':		
					this.viewer.zoom(1); 
					event.preventDefault();
					break;
				case '=':		
					this.viewer.resetView();
					event.preventDefault();
			}
		});
	}

	wireFocusable() {
		document.addEventListener('pointerdown', (event) => {
			const clicked = event.target.closest('.focusable');
			if (!clicked) return;
			this.viewer.setTextId(clicked.id);
			this.viewer.navigateImage();
			this.viewer.updateInstanceIndicator();
		});
		document.addEventListener('pointerover', (event) => {
			const hovered = event.target.closest('.focusable');
			if (!hovered) return;
			this.viewer.setHoverId(hovered.id);
		});
		document.addEventListener('pointerout', (event) => {
			this.viewer.setHoverId(null);
		});
	}

}
