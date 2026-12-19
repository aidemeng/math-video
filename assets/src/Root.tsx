import React from 'react';
import { Composition } from 'remotion';
import { MathVideo } from './Proof';
import { timeline } from './data';
import { CANVAS_H, CANVAS_W, FPS } from './style';

/**
 * 时长完全由 timeline.json 决定 —— 它由 scripts/generate_tts.py 生成，
 * 是整片唯一的时间来源。不要在这里写死帧数。
 */
export const RemotionRoot: React.FC = () => (
  <Composition
    id="Math"
    component={MathVideo}
    durationInFrames={timeline.totalFrames}
    fps={FPS}
    width={CANVAS_W}
    height={CANVAS_H}
  />
);
