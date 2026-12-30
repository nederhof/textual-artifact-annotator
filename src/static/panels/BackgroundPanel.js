import { OptionPanel } from './OptionPanel.js';

export class BackgroundPanel extends OptionPanel {

	constructor(editor) {
		super(editor);
		this.backgroundInput = document.getElementById('background-color');
		this.backgroundInput.addEventListener('input', () => {
			this.editor.setBackgroundColor(this.backgroundInput.value);
		});
	}

	get() {
		return this.backgroundInput.value;
	}

	set(background) {
		this.backgroundInput.value = background;
	}

}
