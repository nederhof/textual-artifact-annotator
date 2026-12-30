import { BLACK } from '../constants.js';
import { OptionPanel } from './OptionPanel.js';

export class ColorOptionPanel extends OptionPanel {

	constructor(editor) {
		super(editor);
		this.slided = false;
		this.outlineEnabled = document.getElementById('outline-enabled');
		this.outlineColorInput = document.getElementById('outline-color');
		this.fillEnabled = document.getElementById('fill-enabled');
		this.fillColorInput = document.getElementById('fill-color');
		this.alphaInput = document.getElementById('alpha');
		this.alphaValue = document.getElementById('alpha-value');
		this.outlineEnabled.addEventListener('change', () => {
			if (!this.outlineEnabled.checked && !this.fillEnabled.checked) {
				this.fillEnabled.checked = true;
				this.fillColorInput.disabled = false;
				this.alphaInput.disabled = false;
				this.alphaInput.style.accentColor = this.fillColorInput.value;
				this.alphaValue.classList.toggle('disabled', false);
			}
			this.outlineColorInput.disabled = !this.outlineEnabled.checked;
			this.processChange(false);
		});
		this.outlineColorInput.addEventListener('input', () => this.processChange(false));
		this.fillEnabled.addEventListener('change', () => {
			if (!this.outlineEnabled.checked && !this.fillEnabled.checked) {
				this.outlineEnabled.checked = true;
				this.outlineColorInput.disabled = false;
			}
			this.fillColorInput.disabled = !this.fillEnabled.checked;
			this.alphaInput.disabled = !this.fillEnabled.checked;
			this.alphaInput.style.accentColor = this.fillColorInput.value;
			this.alphaValue.classList.toggle('disabled', !this.fillEnabled.checked);
			this.processChange(false);
		});
		this.fillColorInput.addEventListener('input', () => {
			this.alphaInput.style.accentColor = this.fillColorInput.value;
			this.processChange(false);
		});
		this.alphaInput.addEventListener('input', () => {
			this.alphaValue.textContent = `${this.alphaInput.value}%`;
			this.processChange(this.slided);
			this.slided = true;
		});
		this.alphaInput.addEventListener('pointerdown', () => {
			this.slided = false;
		});
		this.alphaInput.addEventListener('pointerup', () => {
			this.slided = false;
		});
		this.alphaInput.addEventListener('pointercancel', () => {
			this.slided = false;
		});
	}

	get() {
		const outlineColor = this.outlineEnabled.checked ? this.outlineColorInput.value : null;
		const fillColor = this.fillEnabled.checked ? this.fillColorInput.value : null;
		const alpha = Number(this.alphaInput.value) / 100;
		return { outlineColor, fillColor, alpha };
	}

	set(outlineColor, fillColor, alpha) {
		if (outlineColor == null && fillColor == null) {
			outlineColor = BLACK;
		}
		this.outlineEnabled.checked = outlineColor != null;
		this.outlineColorInput.value = outlineColor ?? BLACK;
		this.outlineColorInput.disabled = outlineColor == null;
		this.fillEnabled.checked = fillColor != null;
		this.fillColorInput.value = fillColor ?? BLACK;
		this.fillColorInput.disabled = fillColor == null;
		this.alphaInput.value = alpha * 100;
		this.alphaInput.disabled = fillColor == null;
		this.alphaInput.style.accentColor = this.fillColorInput.value;
		this.alphaValue.textContent = `${this.alphaInput.value}%`;
		this.alphaValue.classList.toggle('disabled', fillColor == null);
	}

	processChange(suppressUndo) {
		const colors = this.get();
		this.editor.setColors(colors, suppressUndo);
	}

}
