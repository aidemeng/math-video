import { Easing, interpolate } from 'remotion';

/* ============================================================
   画布与配色 —— 风格 DNA，锁定，不要逐题改
   ============================================================
   深底 + 高饱和四色。四色各有固定语义，别混用：
     RED    反例 / 要被推翻的东西 / 需要警惕的项
     BLUE   圆与半径 / 第一类对象
     GREEN  直角与垂直 / 结论性的边
     YELLOW 结论 / 高亮 / 最终答案（全场最亮的颜色只给结论）
   ============================================================ */

export const FPS = 30;
export const CANVAS_W = 1920;
export const CANVAS_H = 1080;

export const BG = '#0d0d12';
export const RED = '#e74c3c';
export const BLUE = '#3498db';
export const GREEN = '#2ecc71';
export const YELLOW = '#f1c40f';

export const INK = '#e9e9f2';
export const MUTED = '#8f8f9e';
export const GIVEN = '#7ec8f0';
export const HAIR = 'rgba(255,255,255,0.13)';
export const PANEL_BG = 'rgba(255,255,255,0.035)';

export const FONT_CN =
  '"PingFang SC","Microsoft YaHei","Hiragino Sans GB","Noto Sans CJK SC",sans-serif';
export const FONT_MATH = '"Cambria Math","STIX Two Math","Latin Modern Math",Georgia,serif';

/* ============================================================
   版面分区 —— 四块，位置都是写死的，各章不许漂移
   ============================================================ */

/** 左侧绘图区（svg viewBox 尺寸，不是屏幕尺寸） */
export const GEO_W = 1100;
export const GEO_H = 860;
export const GEO_LEFT = 30;
export const GEO_TOP = 95;

/** 右侧公式面板 */
export const PANEL_W = 700;
export const PANEL_H = 822;
export const PANEL_RIGHT = 30;
export const PANEL_TOP = 128;

/** 底部字幕条 */
export const CAPTION_H = 110;

/** 顶部标题条 */
export const TOPBAR_H = 62;

/* ============================================================
   缓动 —— 全片统一 bezier(0.4, 0, 0.2, 1)
   ============================================================
   不要用弹跳、旋转、滑入。数学讲解要的是「稳」，观者的注意力
   应该放在几何关系上，而不是动效本身。所有出场只有两种写法：
   淡入（fadeIn）与描边生长（drawIn）。
   ============================================================ */

const EASE = Easing.bezier(0.4, 0, 0.2, 1);

export const fadeIn = (frame: number, from: number, dur = 24): number =>
  interpolate(frame, [from, from + dur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE,
  });

export const fadeOut = (frame: number, from: number, dur = 24): number =>
  interpolate(frame, [from, from + dur], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE,
  });

export const ramp = (frame: number, from: number, dur: number): number =>
  interpolate(frame, [from, from + dur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE,
  });

/** 描边渐进 0→1，元素「被画出来」 */
export const drawIn = (frame: number, from: number, dur = 36): number => ramp(frame, from, dur);

/* ============================================================
   描边动画
   ============================================================
   一律显式算长度，不用 SVG 的 pathLength —— pathLength 会把
   dasharray 的单位改成「路径的几分之几」，和后面要讲的弧长
   计算混在一起就说不清了。
   ============================================================ */

export type Pt = { x: number; y: number };

export const segDash = (a: Pt, b: Pt, p: number) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  return { strokeDasharray: len, strokeDashoffset: len * (1 - p) };
};

export const polar = (c: Pt, r: number, deg: number): Pt => {
  const rad = (deg * Math.PI) / 180;
  return { x: c.x + r * Math.cos(rad), y: c.y - r * Math.sin(rad) };
};

/** 取最短角差 (−180°, 180°]，用于 SVG 小圆弧的方向和长度。 */
export const shortestDelta = (a0: number, a1: number): number => {
  const d = ((((a1 - a0 + 180) % 360) + 360) % 360) - 180;
  return d === -180 ? 180 : d;
};

/**
 * 圆心 c、半径 r（像素）、从 a0 扫到 a1（度，数学正向，y 轴向上）的圆弧。
 * d > 0 表示角度递增，屏幕上为逆时针，对应 SVG 的 sweep = 0。
 */
export const arcPath = (c: Pt, r: number, a0: number, a1: number): string => {
  const d = shortestDelta(a0, a1);
  const s = polar(c, r, a0);
  const e = polar(c, r, a0 + d);
  const large = Math.abs(d) > 180 ? 1 : 0;
  const sweep = d >= 0 ? 0 : 1;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} ${sweep} ${e.x} ${e.y}`;
};

/** 弧长必须按归一化后的跨度算，否则描边动画画不到头 */
export const arcLen = (r: number, a0: number, a1: number): number =>
  r * Math.abs((shortestDelta(a0, a1) * Math.PI) / 180);

export const arcDash = (r: number, a0: number, a1: number, p: number) => {
  const len = arcLen(r, a0, a1);
  return { strokeDasharray: len, strokeDashoffset: len * (1 - p) };
};

/* ============================================================
   坐标映射器 —— 几何坐标 → 屏幕像素
   ============================================================
   不要手算比例尺。把「图形的数学坐标范围」和「要占多大画布」
   交给它，它负责居中、等比缩放、y 轴翻转。
   换题时只改调用处的 bounds（在 src/problem.tsx 里），
   图形坐标可以照抄题目里的数。
   ============================================================ */

export type Mapper = {
  /** 几何坐标 → svg 像素坐标 */
  pt: (gx: number, gy: number) => Pt;
  /** 每个几何单位对应多少像素 */
  scale: number;
  bounds: { xMin: number; xMax: number; yMin: number; yMax: number };
};

export const fitMapper = (opt: {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  /** 目标画布尺寸，默认铺满左侧绘图区 */
  w?: number;
  h?: number;
  /** 四周留白（像素），防止标签贴边被裁 */
  pad?: number;
}): Mapper => {
  const w = opt.w ?? GEO_W;
  const h = opt.h ?? GEO_H;
  const pad = opt.pad ?? 90;
  const spanX = Math.max(opt.xMax - opt.xMin, 1e-9);
  const spanY = Math.max(opt.yMax - opt.yMin, 1e-9);
  const usableW = w - pad * 2;
  const usableH = h - pad * 2;
  const scale = Math.min(usableW / spanX, usableH / spanY);
  // 居中：先算图形在画布内的左上角偏移，再把几何原点平移过去
  const offX = pad + (usableW - spanX * scale) / 2;
  const offY = pad + (usableH - spanY * scale) / 2;
  const pt = (gx: number, gy: number): Pt => ({
    x: offX + (gx - opt.xMin) * scale,
    // y 轴翻转：数学 y 向上，屏幕 y 向下
    y: offY + (opt.yMax - gy) * scale,
  });
  return { pt, scale, bounds: { xMin: opt.xMin, xMax: opt.xMax, yMin: opt.yMin, yMax: opt.yMax } };
};
