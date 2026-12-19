/** Pure geometry and animation helpers. All time comes from the renderer's frame. */
export type Point2 = readonly [number, number];
export type Coordinates = { origin: Point2; scale: number };
export const drawingProgress = (frame: number, start: number, duration: number) =>
  Math.max(0, Math.min(1, (frame - start) / Math.max(1, duration)));
export const lerpPoint = (a: Point2, b: Point2, t: number): Point2 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];
export const mapPoint = (p: Point2, { origin, scale }: Coordinates): Point2 => [
  origin[0] + p[0] * scale,
  origin[1] - p[1] * scale,
];
export function lineIntersection(a: Point2, b: Point2, c: Point2, d: Point2): Point2 {
  const u = [b[0] - a[0], b[1] - a[1]],
    v = [d[0] - c[0], d[1] - c[1]];
  const det = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(det) < 1e-10) throw new Error('Drawing lines have no unique intersection');
  const t = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / det;
  return lerpPoint(a, b, t);
}
export function projectPoint(p: Point2, a: Point2, b: Point2): Point2 {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    length2 = dx * dx + dy * dy;
  if (length2 < 1e-20) throw new Error('Drawing projection needs distinct line points');
  return lerpPoint(a, b, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length2);
}
export function transformPoint(
  p: Point2,
  {
    center = [0, 0],
    rotate = 0,
    scale = 1,
    translate = [0, 0],
  }: { center?: Point2; rotate?: number; scale?: number; translate?: Point2 } = {},
): Point2 {
  const x = (p[0] - center[0]) * scale,
    y = (p[1] - center[1]) * scale;
  return [
    center[0] + x * Math.cos(rotate) - y * Math.sin(rotate) + translate[0],
    center[1] + x * Math.sin(rotate) + y * Math.cos(rotate) + translate[1],
  ];
}
/** Use separate paths across discontinuities. A partial end parameter reveals a curve. */
export function samplePath(
  curve: (t: number) => Point2,
  from: number,
  to: number,
  map: (p: Point2) => Point2,
  segments = 120,
) {
  if (!Number.isInteger(segments) || segments < 1 || segments > 10000)
    throw new Error('Drawing sample count out of range');
  return Array.from({ length: segments + 1 }, (_, i) => {
    const [x, y] = map(curve(from + ((to - from) * i) / segments));
    if (!Number.isFinite(x) || !Number.isFinite(y))
      throw new Error('Drawing curve contains non-finite coordinates');
    return `${i ? 'L' : 'M'}${x},${y}`;
  }).join(' ');
}
/** Screen coordinates; the shorter arc between the two rays. */
export function angleArc(a: Point2, v: Point2, b: Point2, radius = 24) {
  if (radius <= 0 || !Number.isFinite(radius))
    throw new Error('Drawing arc radius must be positive');
  const start = Math.atan2(a[1] - v[1], a[0] - v[0]);
  let delta = Math.atan2(b[1] - v[1], b[0] - v[0]) - start;
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  const point = (t: number): Point2 => [v[0] + radius * Math.cos(t), v[1] + radius * Math.sin(t)];
  const p = point(start),
    q = point(start + delta);
  return `M${p[0]},${p[1]} A${radius},${radius} 0 0 ${delta >= 0 ? 1 : 0} ${q[0]},${q[1]}`;
}
