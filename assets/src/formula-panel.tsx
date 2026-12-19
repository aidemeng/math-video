import katex from 'katex';
import 'katex/dist/katex.min.css';
import React from 'react';
import {
  fadeIn,
  FONT_CN,
  FONT_MATH,
  GIVEN,
  HAIR,
  INK,
  MUTED,
  PANEL_BG,
  PANEL_H,
  PANEL_RIGHT,
  PANEL_TOP,
  PANEL_W,
  RED,
  YELLOW,
} from './style';

/** 公式和推理按对应的台词开始帧依次出现。 */

export type Tone = 'normal' | 'accent' | 'result' | 'muted' | 'given';

export type StepItem = {
  /** 出现帧（绝对帧） */
  from: number;
  /** 主行。用 {分子/分母} 写真分数，例如 'S = 3 + {√3/2}' */
  text: string;
  /** Complex math uses standard LaTeX; text remains a plain-language fallback. */
  latex?: string;
  tone?: Tone;
  /** 行下方的小字批注，用来说「这条为什么成立」 */
  note?: string;
};

const toneColor = (tone: Tone): string => {
  switch (tone) {
    case 'accent':
      return YELLOW;
    case 'result':
      return YELLOW;
    case 'given':
      return GIVEN;
    case 'muted':
      return MUTED;
    default:
      return INK;
  }
};

/**
 * 把 'S = 3 + {√3/2}' 里的 {..} 渲染成上下堆叠的真分数。
 *
 * 简单分数保留轻量写法；嵌套分数、方程组与复杂根式使用 StepItem.latex。
 */
const Inline: React.FC<{ text: string; size: number; color: string }> = ({ text, size, color }) => {
  const parts: React.ReactNode[] = [];
  let rest = text;
  let key = 0;
  while (rest.length > 0) {
    const open = rest.indexOf('{');
    const close = open >= 0 ? rest.indexOf('}', open) : -1;
    if (open < 0 || close < 0) {
      parts.push(<span key={`t${key++}`}>{rest}</span>);
      break;
    }
    if (open > 0) parts.push(<span key={`t${key++}`}>{rest.slice(0, open)}</span>);
    const fraction = rest.slice(open + 1, close);
    if (!/^[^{}/]+\/[^{}/]+$/.test(fraction)) throw new Error('复杂公式请使用 StepItem.latex');
    const [num, den] = fraction.split('/');
    parts.push(
      <span
        key={`f${key++}`}
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          verticalAlign: 'middle',
          margin: '0 0.12em',
          lineHeight: 1,
          transform: 'translateY(-0.06em)',
        }}
      >
        <span style={{ fontSize: size * 0.62, padding: '0 0.18em' }}>{num}</span>
        <span
          style={{ width: '100%', height: 2, background: color, margin: `${size * 0.06}px 0` }}
        />
        <span style={{ fontSize: size * 0.62, padding: '0 0.18em' }}>{den}</span>
      </span>,
    );
    rest = rest.slice(close + 1);
  }
  return <>{parts}</>;
};

export const FormulaPanel: React.FC<{
  title: string;
  steps: StepItem[];
  frame: number;
}> = ({ title, steps, frame }) => (
  <div
    style={{
      position: 'absolute',
      right: PANEL_RIGHT,
      top: PANEL_TOP,
      width: PANEL_W,
      height: PANEL_H,
      borderRadius: 18,
      background: PANEL_BG,
      border: `1px solid ${HAIR}`,
      padding: '34px 40px',
      boxSizing: 'border-box',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: FONT_CN,
    }}
  >
    <div
      style={{
        fontSize: 26,
        letterSpacing: 2,
        color: MUTED,
        fontWeight: 500,
        paddingBottom: 22,
        borderBottom: `1px solid ${HAIR}`,
      }}
    >
      {title}
    </div>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26, marginTop: 30 }}>
      {steps.map((s, i) => {
        const o = fadeIn(frame, s.from, 24);
        if (o <= 0) return null;
        const color = toneColor(s.tone ?? 'normal');
        const isResult = s.tone === 'result';
        return (
          <div
            key={i}
            style={{
              opacity: o,
              padding: isResult ? '20px 24px' : 0,
              borderRadius: 12,
              border: isResult ? `2px solid ${YELLOW}` : 'none',
              background: isResult ? 'rgba(241,196,15,0.07)' : 'transparent',
            }}
          >
            <div
              style={{
                fontFamily: FONT_MATH,
                fontSize: isResult ? 62 : 36,
                lineHeight: 1.35,
                color,
                letterSpacing: 0.5,
              }}
            >
              {s.latex ? (
                <span
                  dangerouslySetInnerHTML={{
                    __html: katex.renderToString(s.latex, {
                      throwOnError: true,
                      trust: false,
                      strict: 'error',
                      output: 'html',
                    }),
                  }}
                />
              ) : (
                <Inline text={s.text} size={isResult ? 62 : 36} color={color} />
              )}
            </div>
            {s.note ? (
              <div
                style={{
                  marginTop: 8,
                  fontSize: 21,
                  color: RED,
                  fontFamily: FONT_CN,
                  letterSpacing: 0.5,
                }}
              >
                {s.note}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  </div>
);
