export class EditorApp {

	constructor() {
		this.editor = null;
		this.toolManager = null;

		this.version = 0;
		this.savedVersion = 0;
		this.saveTimer = null;
		this.savePromise = null;
	}

	async start() {
		this.createEditor();
		this.editor.onChange = () => { 
			this.version++;
			this.scheduleSave();
		 };
		this.createPanels();
		this.createTools();
		this.createRenderer();

		this.wireDoButtons();
		this.wireToolButtons();
		this.wireCanvas();
		this.wireKeyboard();

		await this.editor.loadItems();
		await this.editor.loadGraphics();
		await this.editor.loadAnnotations();

		this.toolManager.activate('view');
		this.editor.renderer.resize();
	}
		
	wireDoButtons() {
		document.getElementById('quit').addEventListener('click', () => {
			this.quit();
		});
		document.getElementById('undo').addEventListener('click', () => {
			this.editor.undo();
		});
		document.getElementById('redo').addEventListener('click', () => {
			this.editor.redo();
		});
	}

	wireToolButtons() {
		document.querySelectorAll('.tool-header').forEach(header => {
			header.addEventListener('click', () => {
					const toolName = header.parentElement.dataset.tool;
					this.toolManager.activate(toolName);
				}
			);
		});
	}

	keyboardDown(event) {
		if (event.key === 'Shift') {
			this.editor.showGuidance(true);
		}
		const isMod = event.ctrlKey || event.metaKey;
		if (isMod) {
			switch (event.key) {
				case 'z':
					event.preventDefault();
					if (event.shiftKey) {
						this.editor.redo();
					} else {
						this.editor.undo();
					}
					break;
				case 'y':
					event.preventDefault();
					this.editor.redo();
					break;
			}
		} else {
			switch (event.key) {
				case 'Delete':
					event.preventDefault();
					this.editor.del();
					break;
				case 'Backspace':
					event.preventDefault();
					this.editor.del();
					break;
				case 'Escape':
					event.preventDefault();
					this.editor.clearAuxiliaryMarkers();
					break;
				case 'v':
					this.toolManager.activate('view');
					break;
				case '.':
					this.toolManager.activate('pointer');
					break;
				case 'r':
					this.toolManager.activate('rectangle');
					break;
				case 'y':
					this.toolManager.activate('polygon');
					break;
				case 'c':
					this.toolManager.activate('corner');
					break;
				case 's':
					this.toolManager.activate('smooth');
					break;
				case 'o':
					this.toolManager.activate('color');
					break;
				case 'q':
					this.editor.showHandles(true);
					break;
				case 'n':
					this.editor.next();
					break;
				case 'p':
					this.editor.previous();
					break;
				case 'h':
					window.open('/help', '_blank');
					break;
				case '[':
					this.editor.zoom(-1);
					break;
				case ']':
					this.editor.zoom(1);
					break;
			}
		}
	}

	keyboardUp(event) {
		switch (event.key) {
			case 'Shift':
				this.editor.showGuidance(false);
				break;
			case 'q':
				this.editor.showHandles(false);
				break;
		}
	}

	keyboardBlur() {
		this.editor.showGuidance(false);
		this.editor.showHandles(false);
	}

	scheduleSave() {
		clearTimeout(this.saveTimer);
		this.saveTimer = setTimeout(
			() => this.saveAnnotations().catch(err => console.error('Could not save changes:', err)), 
			1000);
	}

	saveAnnotations() {
		if (!this.savePromise)
			this.savePromise = this.saveUntilClean().finally(() => this.savePromise = null);
		return this.savePromise;
	}

	async saveUntilClean() {
		while (this.version > this.savedVersion) {
			const v = this.version;
			const response = await fetch('/save', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(this.editor.annotationsToJSON())
			});
			if (!response.ok) {
				throw new Error(`Could not save changes: ${response.status}`);
			}
			this.savedVersion = v;
		}
	}

	async flushSave() {
		clearTimeout(this.saveTimer);
		await this.saveAnnotations();
	}

	async quit() {
		try {
			await this.flushSave();
			const response = await fetch('/quit', { method: 'POST' });
			if (!response.ok) {
				throw new Error(`Shutdown failed: ${response.status}`);
			}
			window.close();
		} catch (err) {
			alert(`Could not save changes: ${err?.message ?? err}`);
			return;
		}
	}

}
