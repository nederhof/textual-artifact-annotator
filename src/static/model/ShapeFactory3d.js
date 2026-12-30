import { Polygon3d } from './Polygon3d.js';
import { BezierPath3d } from './BezierPath3d.js';

export function shapeFromJSON(data) {
	switch (data.type) {
		case 'polygon': 
			return Polygon3d.fromJSON(data);
		case 'bezierPath':
			return BezierPath3d.fromJSON(data);
	}
}
