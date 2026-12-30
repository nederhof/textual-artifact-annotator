import { SELECT_DISTANCE, EXTEND_DISTANCE } from '../constants.js';
import { distance, projectPointOnSegment, bezierPoint } from '../model/utils.js';

export function select_near(p1, p2) {
	return distance(p1, p2) <= SELECT_DISTANCE;
}

export function pointNearBezier(p0, p1, p2, p3, p, zoom) {
	const length = distance(p0, p1) + distance(p1, p2) + distance(p2, p3);
	const n = Math.max(SELECT_DISTANCE, Math.ceil(length / SELECT_DISTANCE));
	let bestDistance = Infinity;
	let bestPoint = null;
	let bestFraction = null;
	let previous = bezierPoint(p0, p1, p2, p3, 0);
	for (let i = 1; i <= n; i++) {
		const current = bezierPoint(p0, p1, p2, p3, i/n);
		const hit = projectPointOnSegment(p, previous, current);
		if (hit.distance < bestDistance) {
			bestDistance = hit.distance;
			bestPoint = hit.point;
			const relativeDist = distance(current, bestPoint) / 
					( distance(current, bestPoint) + distance(previous, bestPoint) );
			bestFraction = (i-relativeDist)/n;
		}
		previous = current;
	}
	const distanceBound = EXTEND_DISTANCE / zoom;
	return bestDistance <= distanceBound && 
			distance(bestPoint, p0) > bestDistance && 
			distance(bestPoint, p3) > bestDistance ? [bestPoint, bestFraction] : [null, null];
}
