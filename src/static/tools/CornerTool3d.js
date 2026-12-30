import { NodeTool3d } from './NodeTool3d.js';

export class CornerTool3d extends NodeTool3d {

	constructor(editor) {
		super(editor, 'corner');
	}

	getHints() {
		return [
			{ key: 'Click', action: 'Add corner node' },
			...super.getHints()
		];
	}
	
}
