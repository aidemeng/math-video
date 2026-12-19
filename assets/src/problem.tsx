import React from 'react';
import { plan, SOURCE as source } from './data';
import { DiagramScene, PlotScene } from './visuals';
import type { Scene, Panel } from './types';
import { GeometryScene } from './geometry-scene';
import { CUSTOM_SCENES } from './custom-scenes';
export const SOURCE = source;
export const SWAP_EXTEND: Record<string, number> = {};
const opening = plan.chapters[0];
export const HOOK = {
  question: plan.title,
  en: 'MATHEMATICS',
  source,
  hasContent: !!(
    opening.steps.length ||
    opening.geometry ||
    opening.plot ||
    opening.diagram ||
    opening.customScene
  ),
};
export const SCENES: Record<string, Scene> = {};
export const PANELS: Record<string, Panel> = {};
for (const chapter of plan.chapters.filter((c) => c.id !== 'hook' || HOOK.hasContent)) {
  PANELS[chapter.id] = (S) => ({
    title: chapter.name,
    steps: chapter.steps.map((s) => ({ from: S(s.lineId), text: s.text || '', latex: s.latex })),
  });
  SCENES[chapter.id] = (ctx) => {
    const { frame, S } = ctx;
    const geometry = chapter.geometry;
    if (frame < S(chapter.lines[0].id)) return null;
    if (CUSTOM_SCENES[chapter.id]) return React.createElement(CUSTOM_SCENES[chapter.id], ctx);
    if (chapter.plot)
      return <PlotScene plot={chapter.plot} name={chapter.name} frame={frame} S={S} />;
    if (!geometry) {
      if (chapter.id === 'ending' && !chapter.diagram) return null;
      const chapters = plan.chapters.filter((c) => c.id !== 'hook' && c.id !== 'ending');
      const nodes = chapters
        .slice(0, 6)
        .map((c, i) => ({ id: 'stage' + i, label: c.name, lineId: chapter.lines[0].id }));
      const diagram = chapter.diagram || {
        nodes,
        edges: nodes.slice(1).map((n, i) => ({ from: nodes[i].id, to: n.id })),
      };
      return <DiagramScene diagram={diagram} name={chapter.name} frame={frame} S={S} />;
    }
    return (
      <GeometryScene
        geometry={geometry}
        name={chapter.name}
        lineIds={chapter.lines.map((l) => l.id)}
        frame={frame}
        S={S}
      />
    );
  };
}

export const VISUAL_IDS = Object.keys(SCENES).filter((id) => {
  const c = plan.chapters.find((c) => c.id === id)!;
  return id !== 'ending' || !!(c.geometry || c.plot || c.diagram || c.customScene);
});
