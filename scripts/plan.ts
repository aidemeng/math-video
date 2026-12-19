import { z } from 'zod';
import katex from 'katex';
import { validateCustomScene } from './scene';
const identity = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/);
const color = z.enum(['blue', 'green', 'yellow', 'red']);
const point = z.strictObject({
  id: identity,
  x: z.number().finite().min(-1000).max(1000),
  y: z.number().finite().min(-1000).max(1000),
  label: z.string().max(12).optional(),
});
const constraint = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('distance'),
    a: identity,
    b: identity,
    value: z.number().finite().positive().max(2000),
  }),
  z.strictObject({
    type: z.literal('equal_distance'),
    a: identity,
    b: identity,
    c: identity,
    d: identity,
  }),
  z.strictObject({
    type: z.literal('perpendicular'),
    a: identity,
    b: identity,
    c: identity,
    d: identity,
  }),
  z.strictObject({
    type: z.literal('parallel'),
    a: identity,
    b: identity,
    c: identity,
    d: identity,
  }),
  z.strictObject({ type: z.literal('collinear'), a: identity, b: identity, c: identity }),
]);
const cue = { lineId: identity, color: color.optional() };
const mark = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('angle'),
    a: identity,
    v: identity,
    b: identity,
    label: z.string().max(12).optional(),
    ...cue,
  }),
  z.strictObject({ type: z.literal('rightAngle'), a: identity, v: identity, b: identity, ...cue }),
  z.strictObject({
    type: z.literal('equal'),
    a: identity,
    b: identity,
    count: z.number().int().min(1).max(2).optional(),
    ...cue,
  }),
  z.strictObject({
    type: z.literal('parallel'),
    a: identity,
    b: identity,
    count: z.number().int().min(1).max(2).optional(),
    ...cue,
  }),
]);
const highlight = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('segment'), a: identity, b: identity, ...cue }),
  z.strictObject({ type: z.literal('triangle'), a: identity, b: identity, c: identity, ...cue }),
]);
const geometry = z.strictObject({
  points: z
    .array(point.extend({ lineId: identity.optional() }))
    .min(2)
    .max(24),
  segments: z
    .array(z.strictObject({ a: identity, b: identity, lineId: identity, color: color.optional() }))
    .max(36),
  circles: z
    .array(
      z.strictObject({
        center: identity,
        radius: z.number().positive().max(1000),
        lineId: identity,
      }),
    )
    .max(6),
  constraints: z.array(constraint).min(1).max(40),
  marks: z.array(mark).max(24).optional(),
  highlights: z.array(highlight).max(16).optional(),
});
const plot = z.strictObject({
  coefficients: z.tuple([
    z.number().finite().min(-1000).max(1000),
    z.number().finite().min(-1000).max(1000),
    z.number().finite().min(-1000).max(1000),
  ]),
  xMin: z.number().finite().min(-1000).max(1000),
  xMax: z.number().finite().min(-1000).max(1000),
  yMin: z.number().finite().min(-1000).max(1000),
  yMax: z.number().finite().min(-1000).max(1000),
  lineId: identity,
  points: z
    .array(
      point.extend({
        lineId: identity.optional(),
        role: z.enum(['curve', 'auxiliary']).optional(),
        visible: z.boolean().optional(),
      }),
    )
    .max(24),
  segments: z
    .array(
      z.strictObject({ a: identity, b: identity, label: z.string().max(16).optional(), ...cue }),
    )
    .max(16)
    .optional(),
});
const diagram = z.strictObject({
  nodes: z
    .array(
      z.strictObject({ id: identity, label: z.string().trim().min(1).max(16), lineId: identity }),
    )
    .min(2)
    .max(6),
  edges: z
    .array(z.strictObject({ from: identity, to: identity }))
    .min(1)
    .max(8),
});
const normalized = (text: string) => text.replace(/[\s。，！？,.!?*]/gu, '');
export const videoPlanShape = {
  title: z.string().trim().min(1).max(40),
  source: z.string().trim().max(60).optional(),
  chapters: z
    .array(
      z.strictObject({
        id: identity,
        name: z.string().trim().min(1).max(30),
        lines: z
          .array(z.strictObject({ id: identity, text: z.string().trim().min(1).max(160) }))
          .min(1)
          .max(8),
        steps: z
          .array(
            z.strictObject({
              lineId: identity,
              text: z.string().trim().min(1).max(100).optional(),
              latex: z.string().trim().min(1).max(600).optional(),
            }),
          )
          .max(6),
        geometry: geometry.optional(),
        plot: plot.optional(),
        diagram: diagram.optional(),
        customScene: z.string().trim().min(1).max(30000).optional(),
      }),
    )
    .min(3)
    .max(12),
};
const schema = z.strictObject(videoPlanShape);
export type VideoPlan = z.infer<typeof schema>;
function requireCondition(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
/** These checks establish structural and declared coordinate consistency only,
 * not completeness of the mathematics or equivalence to the original problem. */
export function validateVideoPlan(input: unknown): VideoPlan {
  const plan = schema.parse(input),
    chapterIds = new Set<string>(),
    lineIds = new Set<string>();
  let narrationSize = 0;
  requireCondition(
    plan.chapters[0].id === 'hook' &&
      plan.chapters[1].id === 'setup' &&
      plan.chapters.at(-1)?.id === 'ending',
    'VIDEO_CHAPTER_ORDER_INVALID: first chapter id must be hook, second must be setup, last must be ending',
  );
  for (const chapter of plan.chapters) {
    requireCondition(!chapterIds.has(chapter.id), 'VIDEO_CHAPTER_ID_REPEATED');
    chapterIds.add(chapter.id);
    const chapterLines = new Set<string>();
    for (const line of chapter.lines) {
      requireCondition(!lineIds.has(line.id), 'VIDEO_LINE_ID_REPEATED');
      lineIds.add(line.id);
      chapterLines.add(line.id);
      narrationSize += line.text.length;
    }
    for (const step of chapter.steps) {
      requireCondition(chapterLines.has(step.lineId), 'VIDEO_CUE_LINE_INVALID');
      requireCondition(step.text || step.latex, 'VIDEO_STEP_EMPTY');
      if (step.latex)
        requireCondition(
          !/\\(?:href|url|html\w*|includegraphics|require)\b/i.test(step.latex),
          'VIDEO_LATEX_RESOURCE_FORBIDDEN',
        );
    }
    for (const step of chapter.steps)
      if (step.latex) {
        try {
          katex.renderToString(step.latex, {
            throwOnError: true,
            trust: false,
            strict: 'error',
            maxExpand: 1000,
            output: 'html',
          });
        } catch (error) {
          throw new Error(
            `VIDEO_LATEX_INVALID: ${chapter.id}/${step.lineId}: ${error instanceof Error ? error.message.slice(0, 400) : 'invalid formula'}`,
          );
        }
      }
    requireCondition(
      [chapter.geometry, chapter.plot, chapter.diagram, chapter.customScene].filter(Boolean)
        .length <= 1,
      'VIDEO_VISUAL_CONFLICT',
    );
    if (chapter.customScene) validateCustomScene(chapter.customScene, chapter.id, chapterLines);
    for (const step of chapter.steps)
      if (step.text)
        requireCondition(
          !chapter.lines.some((l) => normalized(l.text) === normalized(step.text!)),
          'VIDEO_BOARD_NARRATION_REPEATED',
        );
    if (chapter.plot) {
      const p = chapter.plot,
        [a, b, c] = p.coefficients;
      requireCondition(
        p.xMax - p.xMin >= 0.01 && p.yMax - p.yMin >= 0.01,
        'VIDEO_PLOT_RANGE_INVALID',
      );
      requireCondition(chapterLines.has(p.lineId), 'VIDEO_CUE_LINE_INVALID');
      requireCondition(
        new Set(p.points.map((v) => v.id)).size === p.points.length,
        'GEOMETRY_POINT_ID_REPEATED',
      );
      for (const v of p.points)
        if (v.lineId) requireCondition(chapterLines.has(v.lineId), 'VIDEO_CUE_LINE_INVALID');
      for (const v of p.points)
        requireCondition(
          v.x >= p.xMin &&
            v.x <= p.xMax &&
            v.y >= p.yMin &&
            v.y <= p.yMax &&
            (v.role === 'auxiliary' ||
              Math.abs(a * v.x * v.x + b * v.x + c - v.y) <= 1e-6 * Math.max(1, Math.abs(v.y))),
          'VIDEO_PLOT_POINT_INVALID',
        );
      const plotPoints = new Map(p.points.map((v) => [v.id, v]));
      for (const segment of p.segments ?? []) {
        requireCondition(chapterLines.has(segment.lineId), 'VIDEO_CUE_LINE_INVALID');
        const start = plotPoints.get(segment.a),
          end = plotPoints.get(segment.b);
        requireCondition(
          start && end && Math.hypot(start.x - end.x, start.y - end.y) > 1e-8,
          'VIDEO_PLOT_SEGMENT_INVALID',
        );
      }
    }
    if (chapter.diagram) {
      const d = chapter.diagram,
        ids = new Set(d.nodes.map((n) => n.id));
      requireCondition(ids.size === d.nodes.length, 'VIDEO_DIAGRAM_ID_REPEATED');
      for (const n of d.nodes) {
        requireCondition(chapterLines.has(n.lineId), 'VIDEO_CUE_LINE_INVALID');
        requireCondition(
          !chapter.lines.some((l) => normalized(l.text) === normalized(n.label)),
          'VIDEO_DIAGRAM_NARRATION_REPEATED',
        );
      }
      for (const edge of d.edges)
        requireCondition(
          ids.has(edge.from) && ids.has(edge.to) && edge.from !== edge.to,
          'VIDEO_DIAGRAM_EDGE_INVALID',
        );
    }
    if (!chapter.geometry) continue;
    const g = chapter.geometry,
      points = new Map(g.points.map((p) => [p.id, p]));
    requireCondition(points.size === g.points.length, 'GEOMETRY_POINT_ID_REPEATED');
    const checked = new Set<string>();
    function get(id: string | undefined) {
      const p = id && points.get(id);
      requireCondition(p, 'GEOMETRY_POINT_NOT_FOUND');
      return p;
    }
    function vector(a: string | undefined, b: string | undefined) {
      const pa = get(a),
        pb = get(b),
        v = { x: pb.x - pa.x, y: pb.y - pa.y };
      requireCondition(Math.hypot(v.x, v.y) > 1e-8, 'GEOMETRY_DEGENERATE');
      return v;
    }
    const close = (a: number, b: number) =>
      Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
    for (const check of g.constraints) {
      const u = vector(check.a, check.b),
        length = Math.hypot(u.x, u.y);
      let valid = false;
      if (check.type === 'distance') valid = !!check.value && close(length, check.value);
      else if (check.type === 'collinear') {
        const v = vector(check.a, check.c);
        valid = close((u.x * v.y - u.y * v.x) / (length * Math.hypot(v.x, v.y)), 0);
      } else {
        const v = vector(check.c, check.d),
          otherLength = Math.hypot(v.x, v.y);
        if (check.type === 'equal_distance') valid = close(length, otherLength);
        if (check.type === 'parallel')
          valid = close((u.x * v.y - u.y * v.x) / (length * otherLength), 0);
        if (check.type === 'perpendicular')
          valid = close((u.x * v.x + u.y * v.y) / (length * otherLength), 0);
      }
      requireCondition(valid, 'GEOMETRY_CONSTRAINT_FAILED');
      const references =
        check.type === 'distance'
          ? [check.a, check.b]
          : check.type === 'collinear'
            ? [check.a, check.b, check.c]
            : [check.a, check.b, check.c, check.d];
      for (const id of references) {
        get(id);
        checked.add(id);
      }
    }
    for (const p of g.points) requireCondition(checked.has(p.id), 'GEOMETRY_POINT_UNCHECKED');
    for (const segment of g.segments) {
      vector(segment.a, segment.b);
      requireCondition(chapterLines.has(segment.lineId), 'VIDEO_CUE_LINE_INVALID');
    }
    const hasSegment = (a: string, b: string) =>
      g.segments.some((s) => (s.a === a && s.b === b) || (s.a === b && s.b === a));
    for (const p of g.points)
      if (p.lineId) requireCondition(chapterLines.has(p.lineId), 'VIDEO_CUE_LINE_INVALID');
    for (const h of g.highlights ?? []) {
      requireCondition(chapterLines.has(h.lineId), 'VIDEO_CUE_LINE_INVALID');
      vector(h.a, h.b);
      requireCondition(hasSegment(h.a, h.b), 'GEOMETRY_HIGHLIGHT_INVALID');
      if (h.type === 'triangle') {
        const v = vector(h.a, h.c),
          u = vector(h.a, h.b);
        requireCondition(
          hasSegment(h.a, h.c) && hasSegment(h.b, h.c) && Math.abs(u.x * v.y - u.y * v.x) > 1e-8,
          'GEOMETRY_HIGHLIGHT_INVALID',
        );
      }
    }
    const groups = new Map<string, { x: number; y: number }[]>();
    for (const m of g.marks ?? []) {
      requireCondition(chapterLines.has(m.lineId), 'VIDEO_CUE_LINE_INVALID');
      if (m.type === 'angle' || m.type === 'rightAngle') {
        const u = vector(m.v, m.a),
          v = vector(m.v, m.b);
        requireCondition(hasSegment(m.v, m.a) && hasSegment(m.v, m.b), 'GEOMETRY_MARK_INVALID');
        requireCondition(Math.abs(u.x * v.y - u.y * v.x) > 1e-8, 'GEOMETRY_MARK_INVALID');
        if (m.type === 'rightAngle')
          requireCondition(
            close((u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)), 0),
            'GEOMETRY_MARK_INVALID',
          );
      } else {
        const u = vector(m.a, m.b);
        requireCondition(hasSegment(m.a, m.b), 'GEOMETRY_MARK_INVALID');
        const key = m.type + '/' + (m.color ?? 'yellow') + '/' + (m.count ?? 1),
          others = groups.get(key) ?? [];
        for (const v of others)
          requireCondition(
            m.type === 'equal'
              ? close(Math.hypot(u.x, u.y), Math.hypot(v.x, v.y))
              : close((u.x * v.y - u.y * v.x) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)), 0),
            'GEOMETRY_MARK_INVALID',
          );
        others.push(u);
        groups.set(key, others);
      }
    }
    for (const circle of g.circles) {
      get(circle.center);
      requireCondition(chapterLines.has(circle.lineId), 'VIDEO_CUE_LINE_INVALID');
      requireCondition(
        g.constraints.some(
          (c) =>
            c.type === 'distance' &&
            (c.a === circle.center || c.b === circle.center) &&
            close(c.value, circle.radius),
        ),
        'GEOMETRY_CIRCLE_UNCHECKED',
      );
    }
  }
  requireCondition(narrationSize <= 6000, 'VIDEO_NARRATION_TOO_LONG');
  return plan;
}
