import React from 'react';
import type { Diagram, Plot } from './data';
import { Side } from './figure';
import { BLUE, GREEN, YELLOW, RED, INK, MUTED, GEO_W, GEO_H, fadeIn } from './style';
type Timing = { frame: number; S: (id: string) => number; name: string };
export function DiagramScene({ diagram, name, frame, S }: Timing & { diagram: Diagram }) {
  const positions = new Map(
    diagram.nodes.map((node, index) => [
      node.id,
      { x: GEO_W / 2, y: 160 + (index * (GEO_H - 280)) / Math.max(1, diagram.nodes.length - 1) },
    ]),
  );
  return (
    <g>
      <text x="85" y="75" fill={MUTED} fontSize="28">
        {name}
      </text>
      {diagram.edges.map((edge, index) => {
        const a = positions.get(edge.from)!,
          b = positions.get(edge.to)!,
          dy = b.y - a.y;
        const y1 = a.y + Math.sign(dy) * 44,
          y2 = b.y - Math.sign(dy) * 44;
        const from = Math.max(
          S(diagram.nodes.find((n) => n.id === edge.from)!.lineId),
          S(diagram.nodes.find((n) => n.id === edge.to)!.lineId),
        );
        return (
          <g key={index} opacity={fadeIn(frame, from)}>
            <path d={`M${a.x},${y1} L${b.x},${y2}`} fill="none" stroke={GREEN} strokeWidth="4" />
            <path
              d={`M${b.x - 9},${y2 - Math.sign(dy) * 14} L${b.x},${y2} L${b.x + 9},${y2 - Math.sign(dy) * 14}`}
              fill="none"
              stroke={GREEN}
              strokeWidth="4"
            />
          </g>
        );
      })}
      {diagram.nodes.map((node) => {
        const p = positions.get(node.id)!;
        return (
          <g key={node.id} opacity={fadeIn(frame, S(node.lineId))}>
            <rect
              x={p.x - 350}
              y={p.y - 42}
              width="700"
              height="84"
              rx="18"
              fill="#14251f"
              stroke={GREEN}
              strokeWidth="3"
            />
            <text
              x={p.x}
              y={p.y + 12}
              textAnchor="middle"
              fill={INK}
              fontSize={Math.min(34, 620 / Array.from(node.label).length)}
            >
              {node.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
export function PlotScene({ plot, name, frame, S }: Timing & { plot: Plot }) {
  const left = 110,
    right = GEO_W - 90,
    top = 125,
    bottom = GEO_H - 90;
  const x = (v: number) => left + ((v - plot.xMin) / (plot.xMax - plot.xMin)) * (right - left),
    y = (v: number) => bottom - ((v - plot.yMin) / (plot.yMax - plot.yMin)) * (bottom - top);
  const [a, b, c] = plot.coefficients,
    axisX = x(Math.max(plot.xMin, Math.min(plot.xMax, 0))),
    axisY = y(Math.max(plot.yMin, Math.min(plot.yMax, 0)));
  const points = Array.from({ length: 401 }, (_, i) => {
    const value = plot.xMin + ((plot.xMax - plot.xMin) * i) / 400;
    return `${i ? 'L' : 'M'}${x(value)},${y(a * value * value + b * value + c)}`;
  }).join(' ');
  const clip = 'plot-' + plot.lineId;
  const plotPoints = new Map(plot.points.map((p) => [p.id, p]));
  const pointFrom = (p: Plot['points'][number]) => S(p.lineId ?? plot.lineId);
  const colors = { blue: BLUE, green: GREEN, yellow: YELLOW, red: RED };
  return (
    <g>
      <text x="85" y="75" fill={MUTED} fontSize="28">
        {name}
      </text>
      <defs>
        <clipPath id={clip}>
          <rect x={left} y={top} width={right - left} height={bottom - top} />
        </clipPath>
      </defs>
      <path
        d={`M${left},${axisY} H${right} M${axisX},${bottom} V${top}`}
        stroke={MUTED}
        strokeWidth="3"
        fill="none"
      />
      <path
        d={`M${right - 14},${axisY - 8} L${right},${axisY} L${right - 14},${axisY + 8} M${axisX - 8},${top + 14} L${axisX},${top} L${axisX + 8},${top + 14}`}
        stroke={MUTED}
        strokeWidth="3"
        fill="none"
      />
      <text x={right + 12} y={axisY + 12} fill={INK} fontSize="30">
        x
      </text>
      <text x={axisX - 30} y={top - 12} fill={INK} fontSize="30">
        y
      </text>
      {plot.xMin <= 0 && plot.xMax >= 0 && plot.yMin <= 0 && plot.yMax >= 0 ? (
        <text x={axisX - 30} y={axisY + 34} fill={MUTED} fontSize="26">
          O
        </text>
      ) : null}
      <path
        opacity={fadeIn(frame, S(plot.lineId))}
        d={points}
        fill="none"
        stroke={BLUE}
        strokeWidth="5"
        clipPath={`url(#${clip})`}
      />
      {(plot.segments ?? []).map((segment, i) => {
        const a = plotPoints.get(segment.a)!,
          b = plotPoints.get(segment.b)!;
        const from = Math.max(
          S(segment.lineId),
          a.lineId ? pointFrom(a) : S(segment.lineId),
          b.lineId ? pointFrom(b) : S(segment.lineId),
        );
        if (frame <= from) return null;
        const color = colors[segment.color ?? 'yellow'],
          horizontal = Math.abs(a.y - b.y) < 1e-8;
        const labelX = horizontal ? Math.min(x(a.x), x(b.x)) + 16 : Math.max(x(a.x), x(b.x)) + 16;
        const labelY = Math.min(
          bottom - 4,
          Math.max(top + 30, (y(a.y) + y(b.y)) / 2 + (horizontal ? 34 : -14)),
        );
        return (
          <g key={'segment' + i} clipPath={`url(#${clip})`}>
            <Side
              a={{ x: x(a.x), y: y(a.y) }}
              b={{ x: x(b.x), y: y(b.y) }}
              color={color}
              appear={from}
              frame={frame}
            />
            {segment.label && (
              <text x={labelX} y={labelY} fill={color} fontSize="28" opacity={fadeIn(frame, from)}>
                {segment.label}
              </text>
            )}
          </g>
        );
      })}
      {plot.points
        .filter((p) => p.visible !== false)
        .map((p) => {
          const coordinate = `(${p.x}, ${p.y})`,
            label = p.label || p.id;
          const compact = (s: string) =>
            s
              .replace(/[\s]/g, '')
              .replace(/（/g, '(')
              .replace(/）/g, ')')
              .replace(/，/g, ',')
              .replace(/−/g, '-');
          return (
            <g key={p.id} opacity={fadeIn(frame, pointFrom(p))}>
              <circle cx={x(p.x)} cy={y(p.y)} r="7" fill={GREEN} />
              <text
                x={Math.min(right - 180, Math.max(left, x(p.x) + 16))}
                y={Math.min(bottom - 20, Math.max(top + 30, y(p.y) - 18))}
                fill={INK}
                fontSize="28"
              >
                {compact(label).includes(compact(coordinate)) ? label : `${label} ${coordinate}`}
              </text>
            </g>
          );
        })}
    </g>
  );
}
