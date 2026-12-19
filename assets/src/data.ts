import rawPlan from './plan.json';
import rawTimeline from './timeline.json';
import source from './source.json';
export type VisualColor = 'blue' | 'green' | 'yellow' | 'red';
type Cue = { lineId: string; color?: VisualColor };
export type GeometryMark = (
  | { type: 'angle'; a: string; v: string; b: string; label?: string }
  | { type: 'rightAngle'; a: string; v: string; b: string }
  | { type: 'equal' | 'parallel'; a: string; b: string; count?: number }
) &
  Cue;
export type GeometryHighlight = (
  | { type: 'segment'; a: string; b: string }
  | { type: 'triangle'; a: string; b: string; c: string }
) &
  Cue;
export type Geometry = {
  points: { id: string; x: number; y: number; label?: string; lineId?: string }[];
  segments: ({ a: string; b: string } & Cue)[];
  circles: { center: string; radius: number; lineId: string }[];
  marks?: GeometryMark[];
  highlights?: GeometryHighlight[];
};
export type Plot = {
  coefficients: [number, number, number];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  lineId: string;
  points: (Geometry['points'][number] & { role?: 'curve' | 'auxiliary'; visible?: boolean })[];
  segments?: ({ a: string; b: string; label?: string } & Cue)[];
};
export type Diagram = {
  nodes: { id: string; label: string; lineId: string }[];
  edges: { from: string; to: string }[];
};
export type RenderPlan = {
  title: string;
  chapters: {
    id: string;
    name: string;
    lines: { id: string; text: string }[];
    steps: { lineId: string; text?: string; latex?: string }[];
    geometry?: Geometry;
    plot?: Plot;
    diagram?: Diagram;
    customScene?: string;
  }[];
};
export type RenderTimeline = {
  fps: number;
  totalFrames: number;
  offline: boolean;
  audio: string;
  chapters: { id: string; name: string; index: number; startFrame: number; endFrame: number }[];
  lines: {
    id: string;
    chapter: string;
    startFrame: number;
    frames: number;
    segs: { text: string; tone: string; startFrame: number }[];
  }[];
};
export const plan = rawPlan as RenderPlan;
export const timeline = rawTimeline as unknown as RenderTimeline;
export const SOURCE = source.label;
