import { Rectangle } from './Rectangle.js'; 
import { Polygon } from './Polygon.js';
import { BezierPath } from './BezierPath.js';

export function shapeFromJSON(data) {
	switch (data.type) {
		case 'rectangle': 
			return Rectangle.fromJSON(data);
		case 'polygon': 
			return Polygon.fromJSON(data);
		case 'bezierPath':
			return BezierPath.fromJSON(data);
	}
}
