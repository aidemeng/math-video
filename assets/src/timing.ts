export type Line = {
  id: string;
  chapter: string;
  startFrame: number;
  frames: number;
  segs: { startFrame: number }[];
};
export type Chapter = { id: string; startFrame: number; endFrame: number };
export type Timeline = { fps: number; totalFrames: number; lines: Line[]; chapters: Chapter[] };
export type CueSpec = {
  line: string;
  segment?: number;
  edge?: 'start' | 'end';
  offsetFrames?: number;
};
export type CueMap = Record<string, Record<string, CueSpec>>;
export function resolveCue(t: Timeline, cues: CueMap, chapter: string, key: string): number {
  const c = cues[chapter]?.[key];
  if (!c) throw new Error(`缺少 cue: ${chapter}.${key}`);
  const line = t.lines.find((l) => l.id === c.line);
  const ch = t.chapters.find((ch) => ch.id === chapter);
  if (!line || !ch || line.chapter !== chapter) throw new Error(`cue 引用错误: ${chapter}.${key}`);
  if (
    c.segment !== undefined &&
    (c.edge === 'end' || !Number.isInteger(c.segment) || !line.segs[c.segment])
  )
    throw new Error(`cue 片段错误: ${chapter}.${key}`);
  const base =
    c.edge === 'end'
      ? line.startFrame + line.frames
      : c.segment === undefined
        ? line.startFrame
        : line.segs[c.segment].startFrame;
  const f = base + (c.offsetFrames ?? 0);
  if (
    !Number.isInteger(f) ||
    f < ch.startFrame ||
    f >= ch.endFrame ||
    f < line.startFrame ||
    f > line.startFrame + line.frames
  )
    throw new Error(`cue 越界: ${chapter}.${key}`);
  return f;
}
export function sceneWindow(t: Timeline, id: string, extension: Record<string, number>) {
  const i = t.chapters.findIndex((c) => c.id === id);
  if (i < 0) throw new Error(`未知章节 ${id}`);
  const mount = Math.max(0, t.chapters[i].startFrame - 30);
  const nextMount =
    i + 1 < t.chapters.length ? Math.max(0, t.chapters[i + 1].startFrame - 30) : t.totalFrames;
  const unmount = Math.min(t.totalFrames, nextMount + (extension[id] ?? 30));
  return { mount, inst: mount - 30, nextMount, unmount };
}
export function activeScenes(
  t: Timeline,
  frame: number,
  ids: string[],
  extension: Record<string, number>,
) {
  return ids.filter((id) => {
    const w = sceneWindow(t, id, extension);
    return frame >= w.mount && frame < w.unmount;
  });
}

/** Each chapter owns its drawing; never retain an outgoing scene as a hidden fallback. */
export function sceneLayers(t: Timeline, frame: number, ids: string[]) {
  if (frame < 0 || frame >= t.totalFrames) return [];
  const current = t.chapters.find(
    (chapter) => frame >= chapter.startFrame && frame < chapter.endFrame,
  );
  if (current) return ids.includes(current.id) ? [{ id: current.id, frame }] : [];
  const last = t.chapters[t.chapters.length - 1];
  // Hold the final drawing during the silent tail without advancing its animation.
  return last && frame >= last.endFrame && ids.includes(last.id)
    ? [{ id: last.id, frame: last.endFrame - 1 }]
    : [];
}
