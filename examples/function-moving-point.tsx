import React from 'react';
import type { SceneCtx } from './types';
import { BLUE, GREEN, INK, MUTED, YELLOW } from './style';
import { mapPoint, samplePath, drawingProgress } from './math-drawing';
// Cues: curve (draw the parabola), move (move P and its tangent).
export default function Scene({ frame, S }: SceneCtx) {
  const map = (p: readonly [number, number]) => mapPoint(p, { origin: [550, 660], scale: 38 });
  const f = (x: number) => x * x;
  const reveal = drawingProgress(frame, S('curve'), 30);
  const x = -3 + 6 * drawingProgress(frame, S('move'), 90),
    P = map([x, f(x)]),
    H = map([x, 0]);
  const tangent = (t: number): readonly [number, number] => [t, f(x) + 2 * x * (t - x)];
  return (
    <g>
      <text x={100} y={90} fill={INK} fontSize={32}>
        点 P 沿抛物线移动，切线随之变化
      </text>
      <path d="M280 660H820 M550 710V120" fill="none" stroke={MUTED} strokeWidth={3} />
      <text x={820} y={690} fill={MUTED} fontSize={24}>
        x
      </text>
      <text x={565} y={130} fill={MUTED} fontSize={24}>
        y
      </text>
      {reveal > 0 && (
        <path
          d={samplePath((t) => [t, f(t)], -3, 3, map)}
          pathLength={1}
          fill="none"
          stroke={BLUE}
          strokeWidth={4}
          strokeDasharray={1}
          strokeDashoffset={1 - reveal}
        />
      )}
      {frame >= S('move') && (
        <g>
          <path
            d={samplePath(tangent, x - 0.7, x + 0.7, map, 1)}
            fill="none"
            stroke={YELLOW}
            strokeWidth={4}
          />
          <path
            d={`M${P[0]} ${P[1]} L${H[0]} ${H[1]}`}
            stroke={GREEN}
            strokeWidth={2}
            strokeDasharray="8 7"
          />
          <circle cx={P[0]} cy={P[1]} r={7} fill={GREEN} />
          <text x={P[0] + 16} y={P[1] - 12} fill={GREEN} fontSize={26}>
            P
          </text>
          <text x={100} y={770} fill={GREEN} fontSize={28}>
            x = {x.toFixed(2)}　y = {f(x).toFixed(2)}
          </text>
        </g>
      )}
    </g>
  );
}
