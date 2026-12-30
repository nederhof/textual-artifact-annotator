import { NodeTool3d } from './NodeTool3d.js';

export class SmoothTool3d extends NodeTool3d {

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
