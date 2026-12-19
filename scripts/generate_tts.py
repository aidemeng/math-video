#!/usr/bin/env python3
"""从整篇 Edge 词时间戳生成统一的配音、字幕与动画时间轴。"""
from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
AUDIO_DIR = ROOT / 'public' / 'assets' / 'audio'
WORK_DIR = ROOT / 'work' / 'captions'
CACHE_DIR = Path(os.environ.get('VIDEO_TTS_CACHE_DIR', ROOT / 'work' / 'tts_cache'))

DEFAULT_VOICE = 'zh-CN-YunyangNeural'
DEFAULT_RATE = '+0%'

BOUNDARY = 'WordBoundary'
TRACK = 'narration.mp3'

GAP_FRAMES = 6           # 章内行与行之间的留白
CHAPTER_GAP_FRAMES = 20  # 章与章之间的留白
TAIL_FRAMES = 30         # 最终答案画面停留一秒

# 离线估算系数（最小二乘自 30 行真实数据）
CALIB_A = 0.6569
CALIB_B = 0.14082

CHAPTERS = json.loads((ROOT / 'src/narration.json').read_text(encoding='utf-8'))

MARK = re.compile(r'\*\*(.+?)\*\*')


def ensure_dir(path: Path) -> Path:
    path.mkdir(parents=True, exist_ok=True)
    return path


def cache_key(text: str, voice: str, rate: str) -> str:
    h = hashlib.sha256()
    h.update(f'edge-track-v1\x00{voice}\x00{rate}\x00{text}'.encode('utf-8'))
    return h.hexdigest()[:16]


def estimate_seconds(text: str) -> float:
    """离线估算：7.1 字/秒 + 0.66 秒固定停顿。"""
    return CALIB_A + CALIB_B * len(text)


def parse_marked(text: str) -> tuple[str, list[dict]]:
    """返回 (纯文本, 字幕片段)。片段带 tone，供字幕条高亮。"""
    plain_parts: list[str] = []
    segs: list[dict] = []
    pos = 0
    for m in MARK.finditer(text):
        if m.start() > pos:
            segs.append({'text': text[pos:m.start()], 'tone': 'normal'})
        segs.append({'text': m.group(1), 'tone': 'accent'})
        plain_parts.append(text[pos:m.start()])
        plain_parts.append(m.group(1))
        pos = m.end()
    if pos < len(text):
        segs.append({'text': text[pos:], 'tone': 'normal'})
    plain_parts.append(text[pos:])
    plain = ''.join(plain_parts)
    return plain, [s for s in segs if s['text']]


def prepare_speech(text: str) -> str:
    """角的顶点字母逐个朗读，字幕保留原写法。"""
    point_positions: set[int] = set()
    for match in re.finditer(r'(?:∠|角)\s*([A-Z]{1,3})(?![A-Za-z])', text):
        point_positions.update(range(match.start(1), match.end(1)))
    parts: list[str] = []
    for i, char in enumerate(text):
        if i in point_positions and (not parts or not parts[-1].isspace()):
            parts.append(' ')
        parts.append('角' if char == '∠' else char)
    return ''.join(parts)


# ============================================================
# 合成
# ============================================================

def need_edge_tts():
    try:
        import edge_tts  # noqa: F401
        import edge_tts.communicate
        from edge_tts.constants import TRUSTED_CLIENT_TOKEN
        edge_tts.communicate.WSS_URL = (
            'wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1'
            '?Ocp-Apim-Subscription-Key=' + TRUSTED_CLIENT_TOKEN
        )
        return edge_tts
    except ImportError:
        raise SystemExit('配音需要 edge-tts，请在所选 Python 环境执行 python -m pip install -r requirements.txt')


def audio_seconds(path: Path) -> float:
    """Probe encoded audio rather than infer duration from bytes or word boundaries."""
    probe = Path(os.environ['MATH_VIDEO_FFPROBE'])
    raw = subprocess.check_output([str(probe), '-v', 'error', '-show_entries',
        'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', str(path.resolve())],
        cwd=probe.parent, text=True, env={**os.environ, 'DYLD_LIBRARY_PATH': str(probe.parent)}
        if sys.platform == 'darwin' else None)
    value = float(raw.strip())
    if not math.isfinite(value) or value <= 0:
        raise ValueError('音频时长无效')
    return value


class SynthesisError(RuntimeError):
    def __init__(self, kind: str, status: int | None, retry_after: str):
        super().__init__(f'VIDEO_TTS_CONNECTION_FAILED: {kind} status={status or "unavailable"}')
        self.status = status
        self.retry_after = int(retry_after) if retry_after.isdigit() else 0


async def synth_track(text: str, out_path: Path, voice: str, rate: str) -> dict:
    edge_tts = need_edge_tts()
    communicate = edge_tts.Communicate(text, voice, rate=rate, boundary=BOUNDARY)
    audio = bytearray()
    boundaries: list[dict] = []
    try:
        async for chunk in communicate.stream():
            if chunk['type'] == 'audio':
                audio.extend(chunk['data'])
            elif chunk['type'] == 'WordBoundary':
                boundaries.append({
                    't': chunk['offset'] / 1e7,
                    'd': chunk['duration'] / 1e7,
                    'text': chunk['text'],
                })
        if not audio:
            raise OSError('EmptyAudio')
    except Exception as error:
        # 连接地址包含鉴权参数，只报告错误类别和状态。
        status = getattr(error, 'status', None)
        headers = getattr(error, 'headers', None) or {}
        delay = headers.get('Retry-After', '')
        raise SynthesisError(type(error).__name__, status, delay) from None
    out_path.write_bytes(bytes(audio))
    return {
        'duration': audio_seconds(out_path),
        'boundaries': boundaries,
    }


async def narrate(lines: list[dict], text: str, voice: str, rate: str) -> int:
    """整篇合成并校对时间戳，仅缓存对齐成功的音轨。"""
    key = cache_key(text, voice, rate)
    cached_audio = CACHE_DIR / f'{key}.mp3'
    cached_meta = CACHE_DIR / f'{key}.json'
    dest = AUDIO_DIR / TRACK
    cached = cached_audio.is_file() and cached_meta.is_file()
    if cached:
        info = json.loads(cached_meta.read_text(encoding='utf-8'))
        shutil.copyfile(cached_audio, dest)
        info['duration'] = audio_seconds(dest)
        print('复用整篇配音和词时间戳。', flush=True)
    else:
        for attempt in range(3):
            try:
                info = await synth_track(text, dest, voice, rate)
                break
            except SynthesisError as error:
                if attempt == 2 or (error.status and 400 <= error.status < 500
                                    and error.status not in (408, 429)):
                    raise
                backoff = (60 if error.status == 429 else 2) * (2 ** attempt)
                delay = max(backoff, error.retry_after)
                print(f'整篇配音暂时失败，{delay} 秒后重试。{error}', flush=True)
                await asyncio.sleep(delay)

    frames = align_track(lines, info)
    if not cached:
        ensure_dir(CACHE_DIR)
        shutil.copyfile(dest, cached_audio)
        cached_meta.write_text(json.dumps(info, ensure_ascii=False), encoding='utf-8')
    print(f"已对齐 {len(info['boundaries'])} 个词，音轨 {info['duration']:.3f} 秒。", flush=True)
    return frames


def spoken(text: str) -> str:
    """匹配汉字、字母和数字，忽略空格、标点和全半角差异。"""
    text = unicodedata.normalize('NFKC', text.replace('∠', '角')).casefold()
    return ''.join(c for c in text if c.isalnum())


def align_track(lines: list[dict], info: dict) -> int:
    """顺序消耗同一条音轨的词边界，所有帧号直接从绝对时间换算。"""
    duration = info['duration']
    words = (w for w in info['boundaries'] if spoken(w['text']))
    previous = -1.0
    for i, line in enumerate(lines):
        expected = spoken(line['text'])
        starts = []
        while len(starts) < len(expected):
            word = next(words, None)
            if word is None:
                raise ValueError(f"台词 {line['id']} 缺少 Edge 词时间戳，请重新合成。")
            token = spoken(word['text'])
            start = word['t']
            end = start + word['d']
            if not (0 <= start < end <= duration + 0.05 and start >= previous):
                raise ValueError(f"台词 {line['id']} 的词时间戳超出音轨或发生倒序。")
            if not expected.startswith(token, len(starts)):
                raise ValueError(f"台词 {line['id']} 的第 {len(starts)+1} 个字与词时间戳不符，请将公式改为口语并检查断句。")
            starts.extend([round(start * FPS)] * len(token))
            previous = start

        if not starts:
            raise ValueError(f"台词 {line['id']} 没有可朗读的文字。")
        if i and starts[0] <= lines[i - 1]['startFrame']:
            raise ValueError(f"台词 {line['id']} 缺少独立的起始帧。")
        line['startFrame'] = starts[0]
        line['frames'] = min(math.ceil(duration * FPS), math.ceil(end * FPS)) - starts[0]
        offset = 0
        for seg in line['segs']:
            seg['startFrame'] = starts[min(offset, len(starts) - 1)]
            offset += len(spoken(seg['text']))

    if next(words, None) is not None:
        raise ValueError('配音返回了讲稿以外的词时间戳。')
    # 相邻词共用一个视频帧时，优先显示新一句。
    for current, following in zip(lines, lines[1:]):
        current['frames'] = min(current['frames'], following['startFrame'] - current['startFrame'])
    return math.ceil(duration * FPS)


def estimate_silent(lines: list[dict], speeches: list[str]) -> int:
    cursor = 0
    for i, (line, speech) in enumerate(zip(lines, speeches)):
        frames = math.ceil(estimate_seconds(speech) * FPS)
        line['startFrame'] = cursor
        line['frames'] = frames
        offset = 0
        for seg in line['segs']:
            seg['startFrame'] = cursor + min(frames - 1, round(frames * offset / len(line['text'])))
            offset += len(seg['text'])
        chapter_end = i + 1 == len(lines) or lines[i + 1]['chapter'] != line['chapter']
        cursor += frames + (CHAPTER_GAP_FRAMES if chapter_end else GAP_FRAMES)
    return cursor


def srt_time(seconds: float) -> str:
    ms = int(round(seconds * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}'


# ============================================================
# 主流程
# ============================================================

async def build(voice: str, rate: str, provider: str) -> int:
    offline = provider == 'offline'
    ids = [line['id'] for c in CHAPTERS for line in c['lines']]
    if len(ids) != len(set(ids)) or not ids or any(not x for x in ids):
        raise ValueError('台词 ID 必须非空且全局唯一')
    ensure_dir(AUDIO_DIR)
    ensure_dir(WORK_DIR)

    lines_out = []
    speeches = []
    for ci, chapter in enumerate(CHAPTERS):
        for raw in chapter['lines']:
            plain, segs = parse_marked(raw['text'])
            speeches.append(prepare_speech(plain))
            lines_out.append({
                'id': raw['id'],
                'chapter': chapter['id'],
                'chapterName': chapter['name'],
                'chapterIndex': ci + 1,
                'text': plain,
                'segs': segs,
            })

    if offline:
        print(f'静音模式，{len(lines_out)} 句按字数估时。', flush=True)
        track_frames = estimate_silent(lines_out, speeches)
    else:
        # 用句末标点和换行分隔台词，整篇交给一次 Communicate 流。
        text = '\n'.join(s if s[-1] in '。！？；.!?…，,：:' else s + '。' for s in speeches)
        print(f'Edge 整篇配音，{len(lines_out)} 句。', flush=True)
        track_frames = await narrate(lines_out, text, voice, rate)

    for line in lines_out:
        line['seconds'] = round(line['frames'] / FPS, 3)
    chapter_starts = [0] + [
        line['startFrame'] for prev, line in zip(lines_out, lines_out[1:])
        if line['chapter'] != prev['chapter']
    ] + [track_frames]
    chapters_out = [
        {'id': c['id'], 'name': c['name'], 'index': i + 1,
         'startFrame': chapter_starts[i], 'endFrame': chapter_starts[i + 1]}
        for i, c in enumerate(CHAPTERS)
    ]
    total_frames = track_frames + TAIL_FRAMES

    timeline = {
        'provider': provider,
        'fps': FPS,
        'voice': None if offline else voice,
        'rate': rate,
        'offline': offline,
        'audio': '' if offline else TRACK,
        'totalFrames': total_frames,
        'tailFrames': TAIL_FRAMES,
        'chapters': chapters_out,
        'lines': lines_out,
    }
    (ROOT / 'src' / 'timeline.json').write_text(
        json.dumps(timeline, ensure_ascii=False, indent=2) + '\n', encoding='utf-8'
    )
    srt: list[str] = []
    for i, line in enumerate(lines_out, 1):
        t0 = line['startFrame'] / FPS
        t1 = (line['startFrame'] + line['frames']) / FPS
        srt.append(f'{i}\n{srt_time(t0)} --> {srt_time(t1)}\n{line["text"]}\n')
    (WORK_DIR / 'captions.srt').write_text('\n'.join(srt), encoding='utf-8')

    print(f'时间轴共 {total_frames} 帧，{total_frames / FPS:.1f} 秒')
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('--provider', choices=('offline', 'edge'), default='offline')
    parser.add_argument('--voice')
    parser.add_argument('--rate')
    args = parser.parse_args()
    return asyncio.run(build(args.voice or DEFAULT_VOICE, args.rate or DEFAULT_RATE, args.provider))


if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (RuntimeError, ValueError, OSError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error)) from None
