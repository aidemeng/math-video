import React from 'react';
import { BG, fadeIn, fadeOut, FONT_CN, FONT_MATH, HAIR, INK, MUTED, YELLOW } from './style';

/** 开场使用不透明背景，字幕由主合成叠加。 */

export const TopBar: React.FC<{
  chapter: string;
  index: number;
  /** 右上角的题源标注 */
  source: string;
}> = ({ chapter, index, source }) => (
  <div
    style={{
      position: 'absolute',
      left: 40,
      right: 30,
      top: 30,
      height: 62,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottom: `1px solid ${HAIR}`,
      fontFamily: FONT_CN,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 18 }}>
      <span style={{ fontSize: 24, color: YELLOW, fontFamily: FONT_MATH, letterSpacing: 1 }}>
        {String(index).padStart(2, '0')}
      </span>
      <span style={{ fontSize: 32, color: INK, letterSpacing: 2 }}>{chapter}</span>
    </div>
    <span style={{ fontSize: 22, color: MUTED, letterSpacing: 1 }}>{source}</span>
  </div>
);

/** 开场 3~5 秒：只放一个问题，不放任何其它信息 */
export const HookOverlay: React.FC<{
  frame: number;
  /** 离场帧；0 表示不主动离场 */
  out: number;
  /** 大字号的那句问句，用数学写法，例如 'OD ⊥ OE ?' */
  question: string;
  /** 英文主题词，深底上一行拉丁字母能显著提升质感 */
  en: string;
  source: string;
}> = ({ frame, out, question, en, source }) => {
  const o = Math.min(fadeIn(frame, 0, 30), out > 0 ? fadeOut(frame, out, 30) : 1);
  if (o <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: BG,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: o,
        fontFamily: FONT_CN,
      }}
    >
      <div
        style={{
          fontFamily: FONT_MATH,
          fontSize: Math.min(140, Math.max(78, Math.floor(1740 / [...question].length) - 6)),
          maxWidth: 1760,
          textAlign: 'center',
          overflowWrap: 'anywhere',
          color: YELLOW,
          letterSpacing: 6,
          lineHeight: 1.1,
        }}
      >
        {question}
      </div>
      <div
        style={{
          marginTop: 74,
          fontSize: 26,
          color: MUTED,
          letterSpacing: 3,
          fontFamily: FONT_MATH,
        }}
      >
        {en}
      </div>
      <div style={{ marginTop: 12, fontSize: 24, color: MUTED, letterSpacing: 3 }}>{source}</div>
    </div>
  );
};
