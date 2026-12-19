import React from 'react';
import type { SceneCtx } from './types';
import { BLUE, GREEN, INK } from './style';
import { mapPoint, transformPoint, drawingProgress, angleArc, type Point2 } from './math-drawing';
// Cue: transform. One transformation drives the triangle, vertices and labels.
export default function Scene({ frame, S }: SceneCtx) {
  const t = drawingProgress(frame, S('transform'), 90);
  const map = (p: Point2) => mapPoint(p, { origin: [300, 560], scale: 80 });
  const original: Point2[] = [
    [-2, -1],
    [1, -1],
    [-2, 1],
  ];
  const moved = original.map((p) =>
    transformPoint(p, { rotate: (t * Math.PI) / 6, scale: 1 - 0.3 * t, translate: [5 * t, t] }),
  );
  const a = original.map(map),
    b = moved.map(map);
  const center = b.reduce((sum, p) => [sum[0] + p[0] / 3, sum[1] + p[1] / 3], [0, 0]);
  const points = (list: Point2[]) => list.map((p) => p.join(',')).join(' ');
  return (
    <g>
      <text x={100} y={100} fill={INK} fontSize={32}>
        旋转、缩放和平移后，对应角保持相等
      </text>
      <polygon points={points(a)} stroke={BLUE} strokeWidth={4} fill={BLUE} fillOpacity={0.1} />
      <path d={angleArc(a[1], a[0], a[2], 24)} fill="none" stroke={BLUE} strokeWidth={3} />
      {frame >= S('transform') && (
        <g>
          <polygon
            points={points(b)}
            stroke={GREEN}
            strokeWidth={4}
            fill={GREEN}
            fillOpacity={0.15}
          />
          <path d={angleArc(b[1], b[0], b[2], 24)} fill="none" stroke={GREEN} strokeWidth={3} />
          {a.map((p, i) => (
            <path
              key={i}
              d={`M${p[0]} ${p[1]} L${b[i][0]} ${b[i][1]}`}
              stroke={GREEN}
              opacity={0.3}
              strokeDasharray="6 6"
            />
          ))}
          {b.map((p, i) => {
            const dx = p[0] - center[0],
              dy = p[1] - center[1],
              length = Math.hypot(dx, dy);
            return (
              <text
                key={i}
                x={p[0] + (30 * dx) / length}
                y={p[1] + (30 * dy) / length}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={GREEN}
                fontSize={26}
              >
                {['A′', 'B′', 'C′'][i]}
              </text>
            );
          })}
        </g>
      )}
      {a.map((p, i) => (
        <text key={i} x={p[0] - 28} y={p[1] + 30} fill={BLUE} fontSize={26}>
          {['A', 'B', 'C'][i]}
        </text>
      ))}
    </g>
  );
}
