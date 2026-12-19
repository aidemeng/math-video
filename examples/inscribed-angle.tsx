import React from 'react';
import { timeline } from './data';
import { angleArc, drawingProgress, type Point2 } from './math-drawing';
import { BLUE, GREEN, INK, MUTED, YELLOW, fadeIn } from './style';
import type { SceneCtx } from './types';

const O: Point2 = [550, 420],
  r = 310;
const circle = (degrees: number): Point2 => [
  O[0] + r * Math.cos((degrees * Math.PI) / 180),
  O[1] - r * Math.sin((degrees * Math.PI) / 180),
];
const A = circle(210),
  B = circle(330),
  Q = circle(270);

function vertex(p: Point2, label: string, color: string) {
  return (
    <g>
      <circle cx={p[0]} cy={p[1]} r={8} fill={color} />
      <text
        x={O[0] + (p[0] - O[0]) * 1.135}
        y={O[1] + (p[1] - O[1]) * 1.135}
        textAnchor="middle"
        dominantBaseline="central"
        fill={color}
        fontSize={36}
      >
        {label}
      </text>
    </g>
  );
}

function rays(p: Point2, color: string, show: number, radius: number) {
  const unit = (a: Point2) => {
    const x = a[0] - p[0],
      y = a[1] - p[1],
      length = Math.hypot(x, y);
    return [x / length, y / length];
  };
  const u = unit(A),
    v = unit(B),
    bisector = Math.atan2(u[1] + v[1], u[0] + v[0]);
  const angle = (Math.acos(u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI;
  return (
    <g>
      <polyline
        points={[A, p, B].map((pt) => pt.join(',')).join(' ')}
        stroke={color}
        strokeWidth={4}
        fill="none"
      />
      <path d={angleArc(A, p, B, radius)} stroke={color} strokeWidth={5} fill="none" />
      <text
        x={p[0] + (radius + 52) * Math.cos(bisector)}
        y={p[1] + (radius + 52) * Math.sin(bisector)}
        textAnchor="middle"
        dominantBaseline="central"
        fill={color}
        fontSize={39}
        fontWeight={600}
        opacity={show}
      >
        {Math.round(angle)}°
      </text>
    </g>
  );
}

export default function Scene({ frame, S }: SceneCtx) {
  const chapter = timeline.chapters.find((c) => frame >= c.startFrame && frame < c.endFrame)!;
  // 两章都用三句，分别引入构图、改变顶点和解释读数。
  const [, move, explain] = timeline.lines
    .filter((l) => l.chapter === chapter.id)
    .map((l) => S(l.id));
  const conclusion = chapter.id === 'ending';
  const t = drawingProgress(frame, move, explain - move);
  const P = circle(conclusion ? 90 : 90 + 66 * Math.sin(t * 2 * Math.PI));
  const other = conclusion ? fadeIn(frame, move, 20) : 0;
  const center = conclusion ? fadeIn(frame, chapter.startFrame, 18) * (1 - other) : 0;
  return (
    <g>
      <circle cx={O[0]} cy={O[1]} r={r} stroke={MUTED} opacity={0.48} strokeWidth={3} fill="none" />
      <path
        d={`M${A} A${r} ${r} 0 0 0 ${B}`}
        stroke={BLUE}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
        opacity={1 - 0.7 * other}
      />
      <path
        d={`M${A} A${r} ${r} 0 1 1 ${B}`}
        stroke={YELLOW}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
        opacity={other}
      />
      <path d={`M${A} L${B}`} stroke={MUTED} strokeWidth={3} strokeDasharray="10 8" />
      <g opacity={1 - other * 0.72}>
        {rays(P, GREEN, conclusion ? 1 : fadeIn(frame, move), 55)}
        {vertex(P, 'P', GREEN)}
      </g>
      {center > 0 && (
        <g opacity={center}>
          {rays(O, BLUE, 1, 42)}
          <circle cx={O[0]} cy={O[1]} r={6} fill={BLUE} />
          <text x={O[0]} y={O[1] - 20} textAnchor="middle" fontSize={31} fill={INK}>
            O
          </text>
        </g>
      )}
      {other > 0 && (
        <g opacity={other}>
          {rays(Q, YELLOW, fadeIn(frame, explain), 48)}
          {vertex(Q, 'Q', YELLOW)}
        </g>
      )}
      {vertex(A, 'A', INK)}
      {vertex(B, 'B', INK)}
    </g>
  );
}
