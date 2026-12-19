import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { bundle } from '@remotion/bundler';
import {
  openBrowser,
  renderMedia,
  renderStill,
  RenderInternals,
  selectComposition,
} from '@remotion/renderer';
import { PNG } from 'pngjs';
import { validateVideoPlan, type VideoPlan } from './plan';
import type { RenderTimeline } from '../assets/src/data';

const root = fileURLToPath(new URL('../', import.meta.url));
const invocation = process.env.INIT_CWD || process.cwd();
const usage =
  'npm run check|preview|render -- 讲稿.json [--out 目录] [--tts] [--voice 音色] [--rate=+0%] [--scale 0.5]';

async function readPlan(input: string) {
  const draft = JSON.parse((await readFile(input, 'utf8')).replace(/^\uFEFF/, ''));
  const folder = await realpath(dirname(input));
  if (Array.isArray(draft?.chapters)) {
    for (const chapter of draft.chapters) {
      if (chapter?.customSceneFile === undefined) continue;
      const file = chapter.customSceneFile;
      if (
        chapter.customScene !== undefined ||
        typeof file !== 'string' ||
        isAbsolute(file) ||
        !file.endsWith('.tsx')
      )
        throw new Error('customSceneFile 应为讲稿目录内的相对 .tsx 路径，和 customScene 二选一');
      const path = await realpath(resolve(folder, file));
      const local = relative(folder, path);
      if (isAbsolute(local) || local === '..' || local.startsWith('..' + sep))
        throw new Error('自定义场景必须放在讲稿目录内');
      chapter.customScene = await readFile(path, 'utf8');
      delete chapter.customSceneFile;
    }
  }
  return validateVideoPlan(draft);
}

async function prepare(work: string, plan: VideoPlan) {
  const src = join(work, 'src');
  await cp(join(root, 'assets/src'), src, { recursive: true });
  await mkdir(join(work, 'scripts'));
  await copyFile(join(root, 'scripts/generate_tts.py'), join(work, 'scripts/generate_tts.py'));
  const json = (name: string, data: unknown) =>
    writeFile(join(src, name + '.json'), JSON.stringify(data));
  const cues = Object.fromEntries(
    plan.chapters.map((c) => [
      c.id,
      Object.fromEntries(c.lines.map((l) => [l.id, { line: l.id }])),
    ]),
  );
  await json('cues', cues);
  await json('source', { label: plan.source ?? '' });
  await json(
    'narration',
    plan.chapters.map(({ id, name, lines }) => ({ id, name, lines })),
  );
  const imports: string[] = [],
    entries: string[] = [];
  for (const chapter of plan.chapters) {
    if (!chapter.customScene) continue;
    const id = imports.length;
    await writeFile(join(src, 'scene-' + id + '.tsx'), chapter.customScene);
    imports.push('import Scene' + id + " from './scene-" + id + "';");
    entries.push(JSON.stringify(chapter.id) + ':Scene' + id);
  }
  await writeFile(
    join(src, 'custom-scenes.ts'),
    "import type {Scene} from './types';\n" +
      imports.join('\n') +
      '\nexport const CUSTOM_SCENES:Record<string,Scene>={' +
      entries.join(',') +
      '};\n',
  );
  await json('plan', plan);
}

async function narration(
  work: string,
  dest: string,
  plan: VideoPlan,
  opts: { tts?: boolean; voice?: string; rate?: string },
) {
  const venv = join(
    root,
    '.venv',
    process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
  );
  const python =
    process.env.VIDEO_PYTHON ||
    (existsSync(venv) ? venv : process.platform === 'win32' ? 'python' : 'python3');
  const provider = opts.tts ? 'edge' : 'offline';
  const args = [join(work, 'scripts/generate_tts.py'), '--provider', provider];
  if (opts.voice) args.push('--voice=' + opts.voice);
  if (opts.rate) args.push('--rate=' + opts.rate);
  const probe = RenderInternals.getExecutablePath({
    type: 'ffprobe',
    indent: false,
    logLevel: 'error',
    binariesDirectory: null,
  });
  const result = spawnSync(python, args, {
    stdio: 'inherit',
    cwd: work,
    timeout: 600000,
    env: {
      ...process.env,
      PYTHONIOENCODING: 'utf-8',
      VIDEO_TTS_CACHE_DIR: join(dest, '.tts-cache'),
      MATH_VIDEO_FFPROBE: probe,
    },
  });
  if (result.error && 'code' in result.error && result.error.code === 'ETIMEDOUT')
    throw new Error('生成时间轴超过 10 分钟，请稍后重试。');
  if (result.error)
    throw new Error('无法运行 Python，请检查 VIDEO_PYTHON。' + result.error.message);
  if (result.status !== 0) throw new Error('时间轴生成失败，请检查上面的错误。');
  const t: RenderTimeline = JSON.parse(await readFile(join(work, 'src/timeline.json'), 'utf8'));
  if (
    t.audio !== (opts.tts ? 'narration.mp3' : '') ||
    (t.audio && !existsSync(join(work, 'public/assets/audio', t.audio)))
  )
    throw new Error('请检查整篇配音文件。');
  const expected = plan.chapters.flatMap((c) => c.lines.map((l) => [c.id, l.id]));
  if (
    t.fps !== 30 ||
    t.offline !== (provider === 'offline') ||
    t.totalFrames <= 0 ||
    t.totalFrames > 18000 ||
    t.lines.length !== expected.length ||
    t.chapters.length !== plan.chapters.length
  )
    throw new Error('时间轴无效或超过 10 分钟，请拆分讲稿。');
  let previous = 0;
  for (const [i, c] of t.chapters.entries()) {
    if (
      c.id !== plan.chapters[i].id ||
      c.startFrame !== previous ||
      c.endFrame <= c.startFrame ||
      c.endFrame > t.totalFrames
    )
      throw new Error('章节时间错误 ' + c.id);
    previous = c.endFrame;
  }
  previous = 0;
  for (const [i, l] of t.lines.entries()) {
    const c = t.chapters.find((ch) => ch.id === l.chapter);
    const end = l.startFrame + l.frames;
    if (
      !c ||
      l.chapter !== expected[i][0] ||
      l.id !== expected[i][1] ||
      l.startFrame < Math.max(previous, c.startFrame) ||
      l.frames <= 0 ||
      end > c.endFrame ||
      !l.segs.length ||
      l.segs.some((s) => s.startFrame < l.startFrame || s.startFrame >= end)
    )
      throw new Error('请检查台词和字幕时间 ' + l.id);
    previous = end;
  }
  return t;
}

async function exportLesson(
  work: string,
  dest: string,
  t: RenderTimeline,
  scale: number,
  video: boolean,
) {
  const serveUrl = await bundle({
    entryPoint: join(work, 'src/index.ts'),
    rootDir: root,
    outDir: join(work, 'bundle'),
    publicDir: join(work, 'public'),
    enableCaching: false,
  });
  const browser = await openBrowser('chrome', { logLevel: 'error' });
  try {
    const env = {
      serveUrl,
      puppeteerInstance: browser,
      timeoutInMilliseconds: 120_000,
      logLevel: 'error' as const,
    };
    const composition = await selectComposition({ ...env, id: 'Math' });
    if (
      composition.durationInFrames !== t.totalFrames ||
      composition.fps !== 30 ||
      composition.width !== 1920 ||
      composition.height !== 1080
    )
      throw new Error('合成与时间轴不一致。');
    const render = { ...env, composition, licenseKey: process.env.REMOTION_LICENSE_KEY };
    const frames = new Set<number>();
    for (const l of t.lines) frames.add(l.startFrame + Math.floor(l.frames * 0.65));
    for (const c of t.chapters) if (c.id !== 'hook') frames.add(c.endFrame - 1);
    const ordered = [...frames].sort((a, b) => a - b);
    const sheets: string[] = [];
    for (let start = 0; start < ordered.length; start += 12) {
      const part = ordered.slice(start, start + 12);
      const sheet = new PNG({ width: 1288, height: Math.ceil(part.length / 2) * 368 - 8 });
      sheet.data.fill(Buffer.from([36, 36, 44, 255]));
      for (const [i, frame] of part.entries()) {
        const { buffer } = await renderStill({
          ...render,
          frame,
          imageFormat: 'png',
          scale: 1 / 3,
          isProduction: false,
        });
        if (!buffer) throw new Error('关键帧生成失败 ' + frame);
        PNG.bitblt(
          PNG.sync.read(buffer),
          sheet,
          0,
          0,
          640,
          360,
          (i % 2) * 648,
          Math.floor(i / 2) * 368,
        );
      }
      const file = start === 0 ? 'preview.png' : 'preview-' + (sheets.length + 1) + '.png';
      await writeFile(join(work, file), PNG.sync.write(sheet));
      sheets.push(file);
      console.log(file + ' · 帧 ' + part.join(', '));
    }
    if (video) {
      await renderMedia({
        ...render,
        outputLocation: join(work, 'video.mp4'),
        codec: 'h264',
        audioCodec: 'aac',
        scale,
        concurrency: 2,
        isProduction: process.env.NODE_ENV === 'test' ? false : undefined,
      });
    }
    await mkdir(dest, { recursive: true });
    for (const file of sheets) await copyFile(join(work, file), join(dest, file));
    if (video) {
      await copyFile(join(work, 'src/timeline.json'), join(dest, 'timeline.json'));
      await copyFile(join(work, 'work/captions/captions.srt'), join(dest, 'captions.srt'));
      await copyFile(join(work, 'video.mp4'), join(dest, 'video.mp4'));
    }
    console.log(
      '已生成 ' +
        join(dest, video ? 'video.mp4' : 'preview.png') +
        (t.offline ? '（静音估时）' : video ? '（含配音）' : '（按配音时长预览）'),
    );
  } finally {
    await browser.close({ silent: true });
  }
}

async function main() {
  const [action, ...args] = process.argv.slice(2);
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      tts: { type: 'boolean' },
      voice: { type: 'string' },
      rate: { type: 'string' },
      scale: { type: 'string' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  if (!['check', 'preview', 'render'].includes(action) || positionals.length !== 1)
    throw new Error(usage);
  if (!values.tts && (values.rate || values.voice)) throw new Error('指定音色或语速时请加 --tts。');
  const scale = Number(values.scale ?? 1);
  if (![0.25, 0.5, 1].includes(scale)) throw new Error('--scale 可选 0.25、0.5 或 1');
  const input = resolve(invocation, positionals[0]);
  const dest = resolve(invocation, values.out ?? basename(input, '.json') + '-video');
  const plan = await readPlan(input);
  console.log('讲稿校验通过 · ' + plan.title + ' · ' + plan.chapters.length + ' 章');
  if (action === 'check') return;
  const work = await mkdtemp(join(root, '.math-video-'));
  try {
    await prepare(work, plan);
    const t = await narration(work, dest, plan, values);
    await exportLesson(work, dest, t, scale, action === 'render');
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
