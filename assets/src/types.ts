import type { ReactNode } from 'react';
import type { StepItem } from './formula-panel';
export type Cue = (key: string) => number;
export type SceneCtx = {
  frame: number;
  S: Cue;
  mount: number;
  inst: number;
  unmount: number;
  nextMount: number;
};
/** 场景组件返回左侧画布中的 SVG 子元素。 */
export type Scene = (ctx: SceneCtx) => ReactNode;
export type Panel = (S: Cue) => { title: string; steps: StepItem[] };
