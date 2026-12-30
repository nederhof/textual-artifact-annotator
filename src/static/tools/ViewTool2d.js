import { Tool2d } from './Tool2d.js';

export class ViewTool2d extends Tool2d {

	constructor(editor) {
		super(editor, 'view');
	}

	onActivate() {
		this.editor.setActiveNode(null);
	}

	getHints() {
		return [
			{ key: 'Shift', action: 'Display all' },
			...super.getHints()
		];
	}

}
