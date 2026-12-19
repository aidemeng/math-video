# 时间轴与场景接口

让场景默认导出 React 组件，接收 [SceneCtx](../assets/src/types.ts)，返回 1100×860 左侧画布内的 SVG 子元素。渲染器把 TSX 复制到模板目录。按需静态导入 `react`、`remotion`、`./types`、`./style`、`./data`、`./math-drawing`、`./figure`、`./visuals` 或 `./geometry-scene`。

frame 和 S(lineId) 都是完整视频的帧号，帧率为 30。S 只引用本章实际存在的台词 ID，返回该句口播的开始帧。跨章延续图形时，在新章重新定义所需对象和显示时机。若使用 Sequence，useCurrentFrame 返回该 Sequence 内的局部帧，不要直接与全局 S 混用。

使用 `--tts` 时，整条音轨从第 0 帧播放。首词时间触发本句字幕、板书和动画，关键词按对应词的开始时间变色。画面字幕和 SRT 共用每句的起止帧。台词按朗读顺序匹配，重复句也分别计时。时间戳不完整或文本不匹配时停止导出，按报错中的台词 ID 检查口语写法和断句。

画面由帧号确定。使用 interpolate、明确的起止帧和边界截断，避免 CSS animation、计时器、无种子随机数和网络请求。把一个教学动作安排在对应台词内，按需要控制先后顺序。

下面是随一句台词画线的完整示例。将 draw-line 替换为本章实际的台词 ID，坐标按题意设置。

```tsx
import React from 'react';
import {interpolate} from 'remotion';
import type {SceneCtx} from './types';
export default function Scene({frame,S}:SceneCtx){
  const start=S('draw-line');
  const progress=interpolate(frame,[start,start+24],[0,1],{
    extrapolateLeft:'clamp',extrapolateRight:'clamp',
  });
  return <g>
    <circle cx={220} cy={600} r={5} fill="#334155"/>
    <circle cx={780} cy={240} r={5} fill="#334155"/>
    <path d="M220 600 L780 240" pathLength={1}
      fill="none" stroke="#059669" strokeWidth={4}
      strokeDasharray={1} strokeDashoffset={1-progress}/>
  </g>;
}
```

SVG 的 y 轴向下。数学坐标映射到画布时，对 y 取反并统一比例。标记、点和线共用同一坐标映射。
