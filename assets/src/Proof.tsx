import React from 'react';
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from 'remotion';
import { BG, FONT_CN } from './style';
import { FigureSVG } from './figure';
import { CaptionStrip } from './caption-strip';
import { FormulaPanel } from './formula-panel';
import { HookOverlay, TopBar } from './overlays';
import { HOOK, PANELS, SCENES, SOURCE, SWAP_EXTEND, VISUAL_IDS } from './problem';
import { timeline } from './data';
import type { SceneCtx } from './types';
import cues from './cues.json';
import { resolveCue, sceneWindow, sceneLayers } from './timing';

/** 按时间轴调度场景、板书、音轨与字幕。 */

const CH: Record<string, { startFrame: number; endFrame: number; name: string; index: number }> =
  Object.fromEntries(timeline.chapters.map((c) => [c.id, c]));

const HOOK_OUT = CH.setup ? CH.setup.startFrame - 30 : 0;

const S = (id: string, key: string): number => resolveCue(timeline, cues, id, key);
const ctxFor = (id: string, frame: number): SceneCtx => ({
  frame,
  S: (key) => S(id, key),
  ...sceneWindow(timeline, id, SWAP_EXTEND),
});

/** 句间停顿保留当前板书，字幕按朗读区间显示。 */
const lineAt = (frame: number) => {
  let current = timeline.lines[0];
  for (const l of timeline.lines) {
    if (frame >= l.startFrame) current = l;
    else break;
  }
  return current;
};

export const MathVideo: React.FC = () => {
  const frame = useCurrentFrame();
  const current = lineAt(frame);
  const chapter = CH[current.chapter];
  const panelId = current.chapter;
  const panel = PANELS[panelId]?.(S.bind(null, panelId));
  const layers = sceneLayers(timeline, frame, VISUAL_IDS);
  const showChrome = HOOK.hasContent || frame >= CH.setup.startFrame - 12;

  return (
    <AbsoluteFill style={{ background: BG, fontFamily: FONT_CN }}>
      {timeline.audio && <Audio src={staticFile(`assets/audio/${timeline.audio}`)} />}

      {/* 每个场景返回 SVG 子元素，由 FigureSVG 提供画布。 */}
      {layers.map((layer) => (
        <FigureSVG key={layer.id}>{SCENES[layer.id](ctxFor(layer.id, layer.frame))}</FigureSVG>
      ))}

      {showChrome ? (
        <>
          <TopBar chapter={chapter.name} index={chapter.index} source={SOURCE} />
          {panel && panel.steps.length > 0 ? (
            <FormulaPanel title={panel.title} steps={panel.steps} frame={frame} />
          ) : null}
        </>
      ) : null}

      {!HOOK.hasContent && frame < CH.setup.startFrame && (
        <HookOverlay
          frame={frame}
          out={HOOK_OUT}
          question={HOOK.question}
          en={HOOK.en}
          source={HOOK.source}
        />
      )}

      {/* 字幕永远在最上层：开场遮罩期间也要能看到台词 */}
      <CaptionStrip
        segs={current.segs.map((s) => ({
          text: s.text,
          tone: s.tone as 'normal' | 'accent',
          from: s.startFrame,
        }))}
        frame={frame}
        appear={current.startFrame}
        leave={current.startFrame + current.frames}
      />
    </AbsoluteFill>
  );
};
