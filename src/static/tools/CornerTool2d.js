import { NodeTool2d } from './NodeTool2d.js';

export class CornerTool2d extends NodeTool2d {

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
