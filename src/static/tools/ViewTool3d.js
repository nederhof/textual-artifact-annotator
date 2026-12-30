import { Tool3d } from './Tool3d.js';

export class ViewTool3d extends Tool3d {

	constructor(editor) {
		super(editor, 'view');
	}

	onActivate() {
		this.editor.setActiveNode(null);
	}

	getHints() {
		return [
			{ key: 'Space + L Drag', action: 'Rotate' },
			{ key: 'Space + R drag', action: 'Pan' },
			{ key: 'Scroll', action: 'Zoom' },
			{ key: 'Shift', action: 'Display all' },
			...super.getHints()
		];
	}

}
