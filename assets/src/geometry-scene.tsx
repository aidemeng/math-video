import React from 'react';
import type { Geometry, VisualColor } from './data';
import { Side, Dot, Label, AngleMark, RightAngleMark, TickMark } from './figure';
import { BLUE, GREEN, YELLOW, RED, INK, MUTED, fadeIn, GEO_W, GEO_H } from './style';
const colors: Record<VisualColor, string> = { blue: BLUE, green: GREEN, yellow: YELLOW, red: RED };
export function GeometryScene({
  geometry: g,
  name,
  lineIds,
  frame,
  S,
}: {
  geometry: Geometry;
  name: string;
  lineIds: string[];
  frame: number;
  S: (id: string) => number;
}) {
  const points = new Map(g.points.map((p) => [p.id, p]));
  const xs = g.points.map((p) => p.x),
    ys = g.points.map((p) => p.y);
  for (const c of g.circles) {
    const p = points.get(c.center)!;
    xs.push(p.x - c.radius, p.x + c.radius);
    ys.push(p.y - c.radius, p.y + c.radius);
  }
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const scale = Math.min(
    (GEO_W - 200) / Math.max(maxX - minX, 1e-8),
    (GEO_H - 230) / Math.max(maxY - minY, 1e-8),
  );
  const project = (id: string) => {
    const p = points.get(id)!;
    return {
      x: GEO_W / 2 + (p.x - (minX + maxX) / 2) * scale,
      y: GEO_H / 2 - (p.y - (minY + maxY) / 2) * scale,
    };
  };
  const pointFrom = (id: string) => {
    const p = points.get(id)!;
    if (p.lineId) return S(p.lineId);
    const cues = [
      ...g.segments.filter((s) => s.a === id || s.b === id).map((s) => S(s.lineId)),
      ...g.circles.filter((c) => c.center === id).map((c) => S(c.lineId)),
    ];
    return cues.length ? Math.min(...cues) : S(lineIds[0]);
  };
  const segmentFrom = (a: string, b: string) =>
    Math.max(
      pointFrom(a),
      pointFrom(b),
      Math.min(
        ...g.segments
          .filter((s) => (s.a === a && s.b === b) || (s.a === b && s.b === a))
          .map((s) => S(s.lineId)),
      ),
    );
  const current = lineIds.filter((id) => frame >= S(id)).at(-1);
  const highlights = (g.highlights ?? []).filter(
    (h) =>
      h.lineId === current &&
      frame >= segmentFrom(h.a, h.b) &&
      (h.type !== 'triangle' || frame >= Math.max(segmentFrom(h.a, h.c), segmentFrom(h.b, h.c))),
  );
  const dim = highlights.length ? 0.3 : 1;
  return (
    <g>
      {g.circles.map((c, i) => {
        const p = project(c.center);
        return (
          <circle
            key={'c' + i}
            cx={p.x}
            cy={p.y}
            r={c.radius * scale}
            fill="none"
            stroke={BLUE}
            strokeWidth="4"
            opacity={dim * fadeIn(frame, Math.max(S(c.lineId), pointFrom(c.center)))}
          />
        );
      })}
      {g.segments.map((s, i) => (
        <Side
          key={'s' + i}
          a={project(s.a)}
          b={project(s.b)}
          color={s.color ? colors[s.color] : INK}
          appear={segmentFrom(s.a, s.b)}
          frame={frame}
          opacity={dim}
        />
      ))}
      {highlights.map((h, i) => {
        const color = colors[h.color ?? 'yellow'],
          from = S(h.lineId),
          a = project(h.a),
          b = project(h.b);
        return h.type === 'segment' ? (
          <g key={'h' + i} data-highlight="segment">
            <Side a={a} b={b} color={color} appear={from} frame={frame} width={6} dur={18} />
          </g>
        ) : (
          <g key={'h' + i} data-highlight="triangle" opacity={fadeIn(frame, from, 18)}>
            <polygon
              points={[a, b, project(h.c)].map((p) => `${p.x},${p.y}`).join(' ')}
              fill={color}
              fillOpacity={0.12}
              stroke={color}
              strokeWidth={5}
            />
          </g>
        );
      })}
      {(g.marks ?? []).map((m, i) => {
        const from = Math.max(
          S(m.lineId),
          m.type === 'angle' || m.type === 'rightAngle'
            ? Math.max(segmentFrom(m.v, m.a), segmentFrom(m.v, m.b))
            : segmentFrom(m.a, m.b),
        );
        if (frame <= from) return null;
        const color = colors[m.color ?? 'yellow'],
          a = project(m.a),
          b = project(m.b),
          props = { color, appear: from, frame };
        if (m.type === 'rightAngle')
          return <RightAngleMark key={'m' + i} v={project(m.v)} a={a} b={b} {...props} />;
        if (m.type === 'angle')
          return (
            <AngleMark
              key={'m' + i}
              v={project(m.v)}
              a={a}
              b={b}
              label={m.label ?? ''}
              {...props}
            />
          );
        if (m.type === 'equal') {
          const others = g.segments.filter(
            (s) => !((s.a === m.a && s.b === m.b) || (s.a === m.b && s.b === m.a)),
          );
          const distance = (p: { x: number; y: number }, s: (typeof g.segments)[number]) => {
            const c = project(s.a),
              d = project(s.b),
              dx = d.x - c.x,
              dy = d.y - c.y,
              t = Math.max(
                0,
                Math.min(1, ((p.x - c.x) * dx + (p.y - c.y) * dy) / (dx * dx + dy * dy)),
              );
            return Math.hypot(p.x - c.x - t * dx, p.y - c.y - t * dy);
          };
          // Choose a stable position clear of other edges, including later constructions.
          const candidates = [0.5, 1 / 3, 2 / 3, 0.25, 0.75];
          const position =
            candidates.find((t) =>
              others.every(
                (s) => distance({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, s) > 28,
              ),
            ) ?? 0.5;
          const dx = (b.x - a.x) * (position - 0.5),
            dy = (b.y - a.y) * (position - 0.5);
          return (
            <g key={'m' + i} data-mark="equal">
              <TickMark
                a={{ x: a.x + dx, y: a.y + dy }}
                b={{ x: b.x + dx, y: b.y + dy }}
                count={m.count ?? 1}
                {...props}
              />
            </g>
          );
        }
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const reverse = b.x < a.x || (Math.abs(b.x - a.x) < 1e-8 && b.y < a.y);
        const start = reverse ? b : a,
          end = reverse ? a : b,
          ux = (end.x - start.x) / length,
          uy = (end.y - start.y) / length;
        const hasEqual = (g.marks ?? []).some(
          (mark) =>
            mark.type === 'equal' &&
            ((mark.a === m.a && mark.b === m.b) || (mark.a === m.b && mark.b === m.a)),
        );
        const position = hasEqual ? 0.65 : 0.5;
        return (
          <g key={'m' + i} opacity={fadeIn(frame, from, 20)}>
            {Array.from({ length: m.count ?? 1 }, (_, j) => {
              const offset = (j - ((m.count ?? 1) - 1) / 2) * 22,
                x = start.x + (end.x - start.x) * position + ux * offset,
                y = start.y + (end.y - start.y) * position + uy * offset;
              return (
                <path
                  key={j}
                  data-mark="parallel"
                  d={`M${x - ux * 10 + uy * 9},${y - uy * 10 - ux * 9} L${x + ux * 5},${y + uy * 5} L${x - ux * 10 - uy * 9},${y - uy * 10 + ux * 9}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={3.5}
                />
              );
            })}
          </g>
        );
      })}
      {g.points.map((p) => {
        const label = p.label ?? (/^[A-Za-z](?:[0-9]+)?$/.test(p.id) ? p.id : '');
        return (
          <g key={p.id}>
            <Dot p={project(p.id)} color={INK} appear={pointFrom(p.id)} frame={frame} />
            {label && (
              <Label
                p={project(p.id)}
                text={label}
                dx={p.x === minX ? -30 : p.x === maxX ? 30 : 0}
                dy={p.y === minY ? 38 : -38}
                color={INK}
                appear={pointFrom(p.id)}
                frame={frame}
              />
            )}
          </g>
        );
      })}
      <text x="85" y="75" fill={MUTED} fontSize="28">
        {name}
      </text>
    </g>
  );
}
