export class Viewer {

	constructor() {
		this.graphics = null;
		this.hitTester = null;
		this.divider = null;
		this.textPanel = null;
		this.renderer = null;

		this.pageToAnnotations = null;
		this.params = null;
		this.idToAnnotations = null;
		this.focusedId = null;
		this.focusedIndex = null;
		this.hoverId = null;
	}

	/* Rendering */

	render() {
		this.renderer?.render();
	} 

	/* Annotations */

	makeAnnotations(id) {
		this.idToAnnotations = this.pageToAnnotations[id]
		this.render();
	}

	setHoverId(id) {
		if (id !== this.hoverId) {
			this.hoverId = id;
			this.render();
		}
	}

	setTextId(id) {
		if (id !== this.focusedId) {
			document.querySelectorAll('.focusable.selected').forEach((elem) => {
					elem.classList.remove('selected');
			}); 
			document.getElementById(id).classList.add('selected');
			this.focusedId = id;
			this.focusedIndex = null;
			this.render();
		}
	}

	updateInstanceIndicator() {
		const indicator = document.getElementById('instance-indicator');
		if (!this.instancesOutsideScreen() || this.focusedIndex === null) {
			indicator.hidden = true;
			return;
		}
		const annotations = this.idToAnnotations[this.focusedId];
		const n = annotations?.length ?? 0;
		indicator.hidden = n <= 1;
		if (n > 1) {
			indicator.textContent = `${this.focusedIndex + 1} / ${n}`;
		}
	}

	/* Text */

	scrollText(id) {
		document.getElementById(id).scrollIntoView(
			{ behavior: 'smooth', block: 'center', inline: 'nearest' });
	}

	/* Loading */

	async loadContent() {
		const response = await fetch('./content.json');
		const data = await response.json();
		document.title = data.title;
		this.graphics = data.graphics
		const pages = data.pages;
		this.pageToAnnotations = this.parseAnnotations(data.annotations);
		this.params = data.params;
		const buttons = document.getElementById('tab-buttons');
		const contents = document.getElementById('tab-content');
		buttons.replaceChildren();
		contents.replaceChildren();
		for (const page of pages) {
			this.createTab(page, buttons, contents);
		}
		buttons.firstElementChild?.click();
	}

	parseAnnotations(data) {
		return Object.fromEntries(Object.entries(data).map(([id1, innerMap]) => 
				[ id1, Object.fromEntries(Object.entries(innerMap).map(([id2, shapess]) =>
					[ id2, shapess.map(shapes => shapes.map(this.shapeFromJSON)) ]) ) ]));
	}

	createTab(page, buttons, contents) {
		const button = document.createElement('button');
		button.textContent = page.title;
 
		const panel = document.createElement('div');
		panel.id = page.id;
		panel.innerHTML = page.content;
		panel.hidden = true;
 
		button.addEventListener('click', () => {
			for (const child of contents.children) {
				child.hidden = true;
			}
			for (const child of buttons.children) {
				child.classList.remove('active');
			}
			panel.hidden = false;
			button.classList.add('active');
			this.makeAnnotations(page.id);
		});
		buttons.appendChild(button);
		contents.appendChild(panel);
	}

}
