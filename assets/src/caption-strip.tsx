import React from 'react';
import { CAPTION_H, CANVAS_W, FONT_CN, HAIR, INK, YELLOW } from './style';

/** 字幕与 SRT 共用帧区间，关键词在读到该词时变色。 */

export type CapSeg = { text: string; tone: 'normal' | 'accent'; from: number };

const AVAIL = CANVAS_W - 120;
const MAX_SIZE = 38;
const MIN_SIZE = 20;

/**
 * 逐字符估算字宽（em）。中文与全角标点是 1em，西文约 0.58em，空格 0.3em。
 * 用估算而不是真的量文本：需要在渲染前就知道宽度，避免先算后排的闪烁。
 */
const emWidth = (text: string): number => {
  let w = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (ch === ' ') w += 0.3;
    else if (code > 0x2e7f)
      w += 1; // CJK / 全角标点
    else if (/[A-Za-z0-9]/.test(ch)) w += 0.58;
    else w += 0.42;
  }
  return w;
};

export const CaptionStrip: React.FC<{
  segs: CapSeg[];
  frame: number;
  appear: number;
  leave: number;
}> = ({ segs, frame, appear, leave }) => {
  const totalEm = segs.reduce((s, x) => s + emWidth(x.text), 0);
  const charCount = segs.reduce((s, x) => s + [...x.text].length, 0);
  // letterSpacing 每字 1px，所以要扣掉 charCount
  const size = Math.max(MIN_SIZE, Math.min(MAX_SIZE, (AVAIL - charCount) / Math.max(totalEm, 1)));

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: CAPTION_H,
        background: 'rgba(8,8,12,0.94)',
        borderTop: `1px solid ${HAIR}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: FONT_CN,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          whiteSpace: 'pre',
          visibility: frame >= appear && frame < leave ? 'visible' : 'hidden',
        }}
      >
        {segs.map((s, i) => {
          return (
            <span
              key={i}
              style={{
                fontSize: size,
                fontWeight: s.tone === 'accent' ? 500 : 400,
                color: s.tone === 'accent' && frame >= s.from ? YELLOW : INK,
                letterSpacing: 1,
              }}
            >
              {s.text}
            </span>
          );
        })}
      </div>
    </div>
  );
};
