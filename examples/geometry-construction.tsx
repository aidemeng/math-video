import React from 'react';
import type { SceneCtx } from './types';
import { BLUE, GREEN, INK, MUTED } from './style';
import { mapPoint, projectPoint, drawingProgress } from './math-drawing';
// Cues: construct (draw BH), compare (emphasize the resulting right triangles).
export default function Scene({ frame, S }: SceneCtx) {
  const map = (p: readonly [number, number]) => mapPoint(p, { origin: [180, 650], scale: 110 });
  const A = map([0, 0]),
    B = map([4, 3]),
    C = map([6, 0]);
  const H = map(projectPoint([4, 3], [0, 0], [6, 0]));
  const draw = drawingProgress(frame, S('construct'), 30),
    compare = drawingProgress(frame, S('compare'), 18);
  const triangle = (p: readonly number[]) => p.join(',');
  return (
    <g>
      <text x={100} y={100} fill={INK} fontSize={32}>
        作 BH ⊥ AC，观察两个直角三角形
      </text>
      <polygon
        points={`${triangle(A)} ${triangle(B)} ${triangle(C)}`}
        fill="none"
        stroke={MUTED}
        strokeWidth={4}
      />
      <polygon
        points={`${triangle(A)} ${triangle(B)} ${triangle(H)}`}
        fill={BLUE}
        fillOpacity={0.14 * compare}
      />
      <polygon
        points={`${triangle(H)} ${triangle(B)} ${triangle(C)}`}
        fill={GREEN}
        fillOpacity={0.14 * compare}
      />
      <path
        d={`M${B[0]} ${B[1]} L${H[0]} ${H[1]}`}
        pathLength={1}
        stroke={GREEN}
        strokeWidth={4}
        strokeDasharray={1}
        strokeDashoffset={1 - draw}
      />
      <g opacity={draw}>
        <path d={`M${H[0] - 20} ${H[1]} v-20 h20`} fill="none" stroke={GREEN} strokeWidth={3} />
        <text x={H[0] + 10} y={H[1] + 35} fill={GREEN} fontSize={28}>
          H
        </text>
      </g>
      {[
        [A, 'A'],
        [B, 'B'],
        [C, 'C'],
      ].map(([point, label]) => {
        const p = point as readonly number[];
        return (
          <g key={label as string}>
            <circle cx={p[0]} cy={p[1]} r={5} fill={INK} />
            <text x={p[0] + 10} y={p[1] - 15} fill={INK} fontSize={28}>
              {label as string}
            </text>
          </g>
        );
      })}
    </g>
  );
}
