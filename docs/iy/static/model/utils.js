export function unit(x, y) {
	const len = Math.hypot(x, y);
	return len ? { x : x / len, y : y / len } : { x: 0, y: 0 };
}

export function distance(p1, p2) {
	const dx = p2.x - p1.x;
	const dy = p2.y - p1.y;
	return Math.hypot(dx, dy);
}

export function getBounds(nodes) {
	const xs = nodes.map(p => p.x);
	const ys = nodes.map(p => p.y);
	const xMin = Math.min(...xs);
	const xMax = Math.max(...xs);
	const yMin = Math.min(...ys);
	const yMax = Math.max(...ys);
	return { x: xMin, y: yMin, width: xMax-xMin, height: yMax-yMin };
}

export function getBounds3d(nodes) {
	const xs = nodes.map(p => p.x);
	const ys = nodes.map(p => p.y);
	const zs = nodes.map(p => p.z);
	const xMin = Math.min(...xs);
	const xMax = Math.max(...xs);
	const yMin = Math.min(...ys);
	const yMax = Math.max(...ys);
	const zMin = Math.min(...zs);
	const zMax = Math.max(...zs);
	return { xMin, xMax, yMin, yMax, zMin, zMax };
}
export function getCorners3d(nodes) {
	const bounds = getBounds3d(nodes);
	return [
		{ x: bounds.xMin, y: bounds.yMin, z: bounds.zMin },
		{ x: bounds.xMin, y: bounds.yMin, z: bounds.zMax },
		{ x: bounds.xMin, y: bounds.yMax, z: bounds.zMin },
		{ x: bounds.xMin, y: bounds.yMax, z: bounds.zMax },
		{ x: bounds.xMax, y: bounds.yMin, z: bounds.zMin },
		{ x: bounds.xMax, y: bounds.yMin, z: bounds.zMax },
		{ x: bounds.xMax, y: bounds.yMax, z: bounds.zMin },
		{ x: bounds.xMax, y: bounds.yMax, z: bounds.zMax }];
}


export function boundsIncludes(bounds1, bounds2) {
	return bounds1.x <= bounds2.x && bounds1.y <= bounds2.y &&
		bounds2.x + bounds2.width <= bounds1.x + bounds1.width &&
		bounds2.y + bounds2.height <= bounds1.y + bounds1.height;
}

export function projectPointOnSegment(p, a, b) {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const lengthSquared = dx * dx + dy * dy;
	if (lengthSquared === 0) {
		return { distance: distance(p, a), point: a };
	} else {
		const t = Math.max(0, Math.min(1,
					( (p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared));
		const point = { x: a.x + t * dx, y: a.y + t * dy };
		return { distance: distance(p, point), point: point };
	}
}

export function bezierPoint(p0, p1, p2, p3, t) {
	const u = 1 - t;
	return {
		x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
		y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y };
}

export function updateBezierEdge(p1, p2) {
	p1.outHandleX = Math.round(p1.x + (p2.x - p1.x) / 3);
	p1.outHandleY = Math.round(p1.y + (p2.y - p1.y) / 3);
	p2.inHandleX = Math.round(p2.x + (p1.x - p2.x) / 3);
	p2.inHandleY = Math.round(p2.y + (p1.y - p2.y) / 3);
}

export function updateCornerBezier(pre, cur, nex) {
	cur.outHandleX = Math.round(cur.x + (nex.x - cur.x) / 3);
	cur.outHandleY = Math.round(cur.y + (nex.y - cur.y) / 3);
	cur.inHandleX = Math.round(cur.x + (pre.x - cur.x) / 3);
	cur.inHandleY = Math.round(cur.y + (pre.y - cur.y) / 3);
}

export function updateSmoothBezier(pre, cur, nex) {
	const unitPre = unit(cur.x - pre.x, cur.y - pre.y);
	const unitNex = unit(nex.x - cur.x, nex.y - cur.y);
	let unitMid = unit(unitPre.x + unitNex.x, unitPre.y + unitNex.y);
	if (!unitMid.x && !unitMid.y) {
		unitMid = { x: -unitPre.y, y: unitPre.x };
	}
	const dot = Math.max(-1, Math.min(1, unitPre.x * unitNex.x + unitPre.y * unitNex.y));
	const turn = Math.min(Math.acos(dot), 2 * Math.PI / 3);
	const k = 1 / (3 * Math.cos(turn / 4) ** 2);
	const dPre = k * distance(pre, cur);
	const dNex = k * distance(cur, nex);
	cur.inHandleX = Math.round(cur.x - unitMid.x * dPre);
	cur.inHandleY = Math.round(cur.y - unitMid.y * dPre);
	cur.outHandleX = Math.round(cur.x + unitMid.x * dNex);
	cur.outHandleY = Math.round(cur.y + unitMid.y * dNex);
}

export function updateBezierEdge3d(p1, p2) {
	p1.outHandleX = 1 / 3;
	p1.outHandleY = 0;
	p2.inHandleX = 1 / 3;
	p2.inHandleY = 0;
}

export function updateCornerBezier3d(cur) {
	cur.outHandleX = 1 / 3;
	cur.outHandleY = 0;
	cur.inHandleX = 1/ 3;
	cur.inHandleY = 0;
}

export function updateSmoothBezier3d(pre, cur, nex, modelToScreen) {
	const p = modelToScreen(pre);
	const c = modelToScreen(cur);
	const n = modelToScreen(nex);
	const unitPre = unit(c.x - p.x, c.y - p.y);
	const unitNex = unit(n.x - c.x, n.y - c.y);
	let unitMid = unit(unitPre.x + unitNex.x, unitPre.y + unitNex.y);
	if (!unitMid.x && !unitMid.y) {
		unitMid = { x: -unitPre.y, y: unitPre.x };
	}
	const dot = Math.max(-1, Math.min(1, unitPre.x * unitNex.x + unitPre.y * unitNex.y));
	const turn = Math.min(Math.acos(dot), 2 * Math.PI / 3);
	const k = 1 / (3 * Math.cos(turn / 4) ** 2);
	const dPre = k * distance(p, c);
	const dNex = k * distance(c, n);
	const inHandle = { x: c.x - unitMid.x * dPre, y: c.y - unitMid.y * dPre };
	const outHandle = { x: c.x + unitMid.x * dNex, y: c.y + unitMid.y * dNex };
	const incoming = encodeHandle(c, p, inHandle);
	const outgoing = encodeHandle(c, n, outHandle);
	cur.inHandleX = incoming.x;
	cur.inHandleY = incoming.y;
	cur.outHandleX = outgoing.x;
	cur.outHandleY = outgoing.y;
}

export function encodeHandle(node, neighbor, handle) {
	const dx = neighbor.x - node.x;
	const dy = neighbor.y - node.y;
	const len2 = dx * dx + dy * dy;
	if (len2 < 1e-12) return { x: 0, y: 0 };
	const hx = handle.x - node.x;
	const hy = handle.y - node.y;
	return { x: (hx * dx + hy * dy) / len2, y: (-hx * dy + hy * dx) / len2 };
}

export function decodeHandle(node, neighbor, handle) {
	const dx = neighbor.x - node.x;
	const dy = neighbor.y - node.y;
	return { x: node.x + handle.x * dx - handle.y * dy, y: node.y + handle.x * dy + handle.y * dx };
}

export function splitBezier([p0, p1, p2, p3], t=0.5) {
	const lerp = (a, b) => ({ x: (1 - t) * a.x + t * b.x, y: (1 - t) * a.y + t * b.y });
	const q0 = lerp(p0, p1);
	const q1 = lerp(p1, p2);
	const q2 = lerp(p2, p3);
	const r0 = lerp(q0, q1);
	const r1 = lerp(q1, q2);
	const s = lerp(r0, r1);
	return [ [p0, q0, r0, s], [s, r1, q2, p3] ];
}
