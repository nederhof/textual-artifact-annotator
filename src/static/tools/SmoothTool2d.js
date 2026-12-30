import { NodeTool2d } from './NodeTool2d.js';

export class SmoothTool2d extends NodeTool2d {

	constructor(editor) {
		super(editor, 'smooth');
	}
	
	getHints() {
		return [
			{ key: 'Click', action: 'Add smooth node' },
			...super.getHints()
		];
	}

}
