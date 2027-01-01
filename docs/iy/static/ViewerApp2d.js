import { Viewer2d } from './Viewer2d.js';
import { ViewerRenderer2d } from './rendering/ViewerRenderer2d.js';
import { HitTester2d } from './rendering/HitTester2d.js';

export class ViewerApp2d {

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
		
		this.viewer.renderer.resize();
		this.viewer.render();
	}

	createViewer() {
		this.viewer = new Viewer2d();
	}

	createRenderer() {
		this.viewer.app = document.getElementById('app');
		this.viewer.canvas = document.getElementById('canvas');
		this.viewer.divider = document.getElementById('divider');
		this.viewer.textPanel = document.getElementById('text-panel');
		this.viewer.renderer = new ViewerRenderer2d(this.viewer);
		this.viewer.renderer.resize();
		this.viewer.hitTester = new HitTester2d(this.viewer);
		
		window.addEventListener('resize', () => {
				this.viewer.renderer.resize();
				this.viewer.render();
			}
		);
	}

	wireCanvas() {
		this.viewer.canvas.addEventListener('pointerdown', event => {
			this.viewer.canvas.setPointerCapture(event.pointerId);
			this.panActive = true;
			this.dragged = false;
			this.panLastX = event.clientX;
			this.panLastY = event.clientY;
		});
		this.viewer.canvas.addEventListener('pointermove', event => {
			if (this.panActive) {
				const dx = event.clientX - this.panLastX;
				const dy = event.clientY - this.panLastY;
				this.viewer.view.offsetX += dx;
				this.viewer.view.offsetY += dy;
				this.viewer.clampView();
				this.panLastX = event.clientX;
				this.panLastY = event.clientY;
				if (dx || dy)
					this.dragged = true;
				this.viewer.render();
			} else {
				this.viewer.hoverImage(event);
			}
		});
		this.viewer.canvas.addEventListener('pointerup', event => {
			if (!this.dragged)
				this.viewer.clickImage(event);
			this.panActive = false;
		});
		this.viewer.canvas.addEventListener('pointercancel', event => {
			this.panActive = false;
		});
		this.viewer.canvas.addEventListener('lostpointercapture', event => {
			this.panActive = false;
		});
		this.viewer.canvas.addEventListener('wheel', event => {
			event.preventDefault();
			this.viewer.handleZoom(event);
		}, { passive: false });
		const observer = new ResizeObserver(() => {
			this.viewer.canvas.width = this.viewer.canvas.clientWidth;
			this.viewer.canvas.height = this.viewer.canvas.clientHeight;
			this.viewer.renderer.resize();
			this.viewer.handleResize();
		});
		observer.observe(this.viewer.canvas);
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
			const FACTOR = 1.1;
			switch (event.key) {
				case 'ArrowLeft':
					this.viewer.move(STEP, 0); break;
				case 'ArrowRight':
					this.viewer.move(-STEP, 0); break;
				case 'ArrowUp':
					this.viewer.move(0, STEP); break;
				case 'ArrowDown':
					this.viewer.move(0, -STEP); break;
				case '<':		
					this.viewer.zoom(1 / FACTOR); break;
				case '>':		
					this.viewer.zoom(FACTOR); break;
				default:
					return;
			}
			event.preventDefault();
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
