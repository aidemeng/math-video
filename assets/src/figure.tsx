import React from 'react';
import {
  arcDash,
  arcPath,
  drawIn,
  fadeIn,
  FONT_MATH,
  GEO_H,
  GEO_LEFT,
  GEO_TOP,
  GEO_W,
  INK,
  MUTED,
  Pt,
  segDash,
  shortestDelta,
} from './style';

/* ============================================================
   几何图元库
   ============================================================
   每个图元都遵循同一个契约：`appear` 是它的出场帧，`frame` 是当前帧，
   内部自己算透明度/描边进度。所以调用方只关心「什么时候出现」，
   不关心怎么动。

   为什么不用 <animate> 或 CSS 动画：Remotion 里一切必须是帧的纯函数，
   否则渲染出来的每一帧都不可复现，多进程渲染会拼出错误结果。
   ============================================================ */

export const Dot: React.FC<{ p: Pt; color: string; appear: number; frame: number; r?: number }> = ({
  p,
  color,
  appear,
  frame,
  r = 7,
}) => {
  const o = fadeIn(frame, appear, 20);
  if (o <= 0) return null;
  return <circle cx={p.x} cy={p.y} r={r} fill={color} opacity={o} />;
};

/** 顶点字母。dx/dy 是相对点的偏移，用来避开线条与其它标签 */
export const Label: React.FC<{
  p: Pt;
  text: string;
  dx: number;
  dy: number;
  color: string;
  appear: number;
  frame: number;
  size?: number;
}> = ({ p, text, dx, dy, color, appear, frame, size = 38 }) => {
  const o = fadeIn(frame, appear, 24);
  if (o <= 0) return null;
  return (
    <text
      x={p.x + dx}
      y={p.y + dy}
      fill={color}
      opacity={o}
      fontFamily={FONT_MATH}
      fontSize={size}
      fontStyle="italic"
      textAnchor="middle"
      dominantBaseline="central"
    >
      {text}
    </text>
  );
};

/** 线段。出场方式是从一端「长」到另一端 */
export const Side: React.FC<{
  a: Pt;
  b: Pt;
  color: string;
  appear: number;
  frame: number;
  width?: number;
  opacity?: number;
  /** 生长帧数。继承来的底图要传 1（一帧到位），否则交接处会闪 */
  dur?: number;
}> = ({ a, b, color, appear, frame, width = 3, opacity = 1, dur = 36 }) => {
  const p = drawIn(frame, appear, dur);
  if (p <= 0 || opacity <= 0) return null;
  return (
    <line
      x1={a.x}
      y1={a.y}
      x2={b.x}
      y2={b.y}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      opacity={opacity}
      {...segDash(a, b, p)}
    />
  );
};

/** 圆弧（圆、半圆、角弧都用它） */
export const ArcEl: React.FC<{
  c: Pt;
  r: number;
  a0: number;
  a1: number;
  color: string;
  appear: number;
  frame: number;
  width?: number;
  opacity?: number;
  dur?: number;
}> = ({ c, r, a0, a1, color, appear, frame, width = 3, opacity = 1, dur = 42 }) => {
  const p = drawIn(frame, appear, dur);
  if (p <= 0 || opacity <= 0) return null;
  return (
    <path
      d={arcPath(c, r, a0, a1)}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      opacity={opacity}
      {...arcDash(r, a0, a1, p)}
    />
  );
};

/** 直角标记：在顶点 v 处，朝 a、b 两个方向各走 size，画一个小方框 */
export const RightAngleMark: React.FC<{
  v: Pt;
  a: Pt;
  b: Pt;
  color: string;
  appear: number;
  frame: number;
  size?: number;
}> = ({ v, a, b, color, appear, frame, size = 30 }) => {
  const o = fadeIn(frame, appear, 20);
  if (o <= 0) return null;
  const ua = { x: a.x - v.x, y: a.y - v.y };
  const ub = { x: b.x - v.x, y: b.y - v.y };
  const na = {
    x: (ua.x / Math.hypot(ua.x, ua.y)) * size,
    y: (ua.y / Math.hypot(ua.x, ua.y)) * size,
  };
  const nb = {
    x: (ub.x / Math.hypot(ub.x, ub.y)) * size,
    y: (ub.y / Math.hypot(ub.x, ub.y)) * size,
  };
  const d = `M ${v.x + na.x} ${v.y + na.y} L ${v.x + na.x + nb.x} ${v.y + na.y + nb.y} L ${
    v.x + nb.x
  } ${v.y + nb.y}`;
  const p = drawIn(frame, appear, 26);
  return (
    <path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={3.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={o}
      strokeDasharray={size * 2}
      strokeDashoffset={size * 2 * (1 - p)}
    />
  );
};

/**
 * 等长标记：在线段中点画 count 条垂直短线。
 * count=1 表示两段等长，count=2 表示与另一处「双杠」的线段等长。
 * 这是几何题里最省字的表达方式 —— 一个记号替代一句「AB = AC」。
 */
export const TickMark: React.FC<{
  a: Pt;
  b: Pt;
  count?: number;
  color: string;
  appear: number;
  frame: number;
  size?: number;
}> = ({ a, b, count = 1, color, appear, frame, size = 13 }) => {
  const o = fadeIn(frame, appear, 20);
  if (o <= 0) return null;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const ux = (b.x - a.x) / len;
  const uy = (b.y - a.y) / len;
  const nx = -uy;
  const ny = ux;
  const offs = count === 1 ? [0] : [-size * 0.85, size * 0.85];
  return (
    <g opacity={o}>
      {offs.map((off) => (
        <line
          key={off}
          x1={mx + ux * off - nx * size}
          y1={my + uy * off - ny * size}
          x2={mx + ux * off + nx * size}
          y2={my + uy * off + ny * size}
          stroke={color}
          strokeWidth={3.5}
          strokeLinecap="round"
        />
      ))}
    </g>
  );
};

/** 线段中点的长度/关系标签。nx/ny 决定往哪一侧摆 */
export const SegLabel: React.FC<{
  a: Pt;
  b: Pt;
  text: string;
  color: string;
  appear: number;
  frame: number;
  nx: number;
  ny: number;
  size?: number;
}> = ({ a, b, text, color, appear, frame, nx, ny, size = 30 }) => {
  const o = fadeIn(frame, appear, 24);
  if (o <= 0) return null;
  return (
    <text
      x={(a.x + b.x) / 2 + nx}
      y={(a.y + b.y) / 2 + ny}
      fill={color}
      opacity={o}
      fontFamily={FONT_MATH}
      fontSize={size}
      textAnchor="middle"
      dominantBaseline="central"
    >
      {text}
    </text>
  );
};

/**
 * 角标记：以 v 为顶点，从 a 方向扫到 b 方向的弧 + 角名。
 * 角的跨度与弧心位置见 style.ts 里 shortestDelta 的说明。
 */
export const AngleMark: React.FC<{
  v: Pt;
  a: Pt;
  b: Pt;
  label: string;
  radius?: number;
  color: string;
  appear: number;
  frame: number;
}> = ({ v, a, b, label, radius = 58, color, appear, frame }) => {
  const o = fadeIn(frame, appear, 24);
  if (o <= 0) return null;
  const angOf = (p: Pt) => (Math.atan2(-(p.y - v.y), p.x - v.x) * 180) / Math.PI;
  const a0 = angOf(a);
  const a1 = angOf(b);
  // 角平分线也必须走最短路径，否则跨 ±180° 的角会把角名甩到反方向去
  const d = shortestDelta(a0, a1);
  const p = drawIn(frame, appear, 30);
  const mid = a0 + d / 2;
  const rad = (mid * Math.PI) / 180;
  return (
    <g opacity={o}>
      <path
        d={arcPath(v, radius, a0, a1)}
        fill="none"
        stroke={color}
        strokeWidth={3}
        {...arcDash(radius, a0, a1, p)}
      />
      <text
        x={v.x + (radius + 40) * Math.cos(rad)}
        y={v.y - (radius + 40) * Math.sin(rad)}
        fill={color}
        fontFamily={FONT_MATH}
        fontSize={30}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {label}
      </text>
    </g>
  );
};

/** 填充多边形：用来强调一块区域（某个三角形、某个四边形、最终要求的面积） */
export const Polygon: React.FC<{
  pts: Pt[];
  color: string;
  appear: number;
  frame: number;
  fillOpacity?: number;
}> = ({ pts, color, appear, frame, fillOpacity = 0.16 }) => {
  const o = fadeIn(frame, appear, 26);
  if (o <= 0) return null;
  const d = pts.map((p) => `${p.x},${p.y}`).join(' ');
  return (
    <g opacity={o}>
      <polygon points={d} fill={color} fillOpacity={fillOpacity} />
      <polygon points={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
    </g>
  );
};

/* ============================================================
   章节间共享的底图
   ============================================================
   底图暗化系数：各章必须用同一个值，否则交接处亮度会跳一下。
   ============================================================ */

export const DIM = 0.42;

export const dimColor = (on: boolean, base = INK): string => (on ? base : MUTED);

/* ============================================================
   画布容器
   ============================================================
   用 svg 的 viewBox 而不是 div 绝对定位：几何坐标只需按「数学单位」
   思考，缩放交给 mapper，图形永远等比、永不错位。
   ============================================================ */

export const FigureSVG: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    viewBox={`0 0 ${GEO_W} ${GEO_H}`}
    width={GEO_W}
    height={GEO_H}
    style={{ position: 'absolute', left: GEO_LEFT, top: GEO_TOP }}
  >
    {children}
  </svg>
);
