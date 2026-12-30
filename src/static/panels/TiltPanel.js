import { OptionPanel } from './OptionPanel.js';

export class TiltPanel extends OptionPanel {

	constructor(editor) {
		super(editor);
		this.tiltInput = document.getElementById('tilt');
		this.tiltValue = document.getElementById('tilt-value');
		this.tiltInput.addEventListener('input', () => {
			const val = this.tiltInput.value;
			this.tiltValue.textContent = `${val}°`; 
			this.editor.renderer.setObjectOrientation(val, 0, 0);
		});
	}

	set(val) {
		this.tiltInput.value = val;
		this.tiltValue.textContent = `${val}°`;
	}

}
