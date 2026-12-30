export class ToolManager {

	constructor() {
		this.tools = new Map();
		this.activeTool = null;
	}

	register(tool) {
		this.tools.set(tool.name, tool);
	}

	activate(name) {
		const tool = this.tools.get(name);
		if (!tool) {
			return;
		}
		this.activeTool?.onDeactivate();
		this.activeTool = tool;
		tool.onActivate();
		this.updateUI();
		this.updateHints();
	}

	updateUI() {
		document.querySelectorAll('.tool').forEach(tool => {
			const active = tool.dataset.tool === this.activeTool.name;
			tool.classList.toggle('active', active);
		});
	}

	updateHints() {
		const container = document.getElementById('tool-hints');
		container.innerHTML = '';
		const hints = this.activeTool?.getHints() ?? [];
		for (const hint of hints) {
			const div = document.createElement('div');
			div.className = 'shortcut';
			div.innerHTML = `<span class="shortcut-key">${hint.key}</span>: ${hint.action}`;
			container.appendChild(div);
		}
	}

	handlePointerDown(event) {
		this.activeTool?.onPointerDown(event);
	}

	handlePointerMove(event) {
		this.activeTool?.onPointerMove(event);
	}

	handlePointerUp(event) {
		this.activeTool?.onPointerUp(event);
	}

	handlePointerCancel() {
		this.activeTool?.onPointerCancel();
	}

}
