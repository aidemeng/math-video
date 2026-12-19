---
name: math-video
description: 将数学题、题目截图、定理或老师的讲稿制作或修改为二维数学讲解动画。适用于讲题视频、方法微课、几何作图与证明、函数动点、分步板书、带中文字幕或配音的横屏 MP4，以及讲稿检查和关键帧预览。使用随包的 React、SVG、KaTeX 和 Remotion 模板在本地渲染。
---

# 二维数学讲解动画

接收自然语言、图片或现成讲稿。由你解题、写讲稿、安排动画并运行工具。默认面向初中生，使用中文、16∶9 横屏、1920×1080、30 fps。用户给出年级、时长、讲法或用途时按其要求编排。

## 先确定学生要看懂什么

- **讲一道题**　逐项核对已知条件、图中标记和各小问。独立推导并复算答案。只在缺失信息会改变答案时追问。说明为什么想到这一步，让图上对应的对象先出现，再给出推理和结果。
- **讲定理或方法**　从一个可观察的问题切入，让学生先猜，再演示、解释依据，最后用变式或反例说明适用条件。动态观察后补上推理依据。保留老师确认的主线和例题，发现数学错误时指出并纠正。
- **改已有视频**　先读取已有讲稿和场景，保留无关章节、台词 ID、音色和题源。多道例题分章独立作图，标明用户给出的真实出处。原创例题不编试卷名和题号。

## 准备运行环境

将 `math-video` 解压到任意可写目录，在 `SKILL.md` 所在目录执行以下命令。

- 讲稿校验需要 Node.js 22.12.0 或更高版本和 npm，推荐 Node.js 24。
- 预览和导出还需要 Python 3.10 或更高版本及系统中文字体。首次渲染会联网下载 Chrome Headless Shell。中文显示为方框时，可安装 Noto Sans CJK。
- 程序优先使用 `VIDEO_PYTHON` 指定的解释器，其次查找本目录的 `.venv`，最后调用系统的 `python`（Windows）或 `python3`（macOS、Linux）。

首次使用或依赖锁文件变化时安装依赖。

```sh
npm ci --no-audit --no-fund
```

## 制作与检查

1. 在作品目录下编写 `lesson.json`。按需阅读[讲稿格式](references/plan.md)。普通几何可复制[等腰三角形示例](examples/isosceles.json)后修改。动点参考[圆周角讲稿](examples/inscribed-angle.json)和[配套场景](examples/inscribed-angle.tsx)，把两份文件放在一起。
2. 先校验，再生成关键帧。打开所有 `preview*.png`，按台词逐格核对图形、公式、标签、字幕和答案。检查动点起止、中间及退化位置。看不清的地方先改讲稿或场景再预览。用户只要脚本或预览时，停在对应阶段。
3. 用户要视频时，按下方配音规则选择参数并导出。检查实际时长、音轨、字幕和最后一帧。成片的时间轴以此次导出为准。返回可播放的 MP4、字幕和可编辑的讲稿与自定义场景路径。说明实际音色或静音状态。

```sh
npm run check -- examples/isosceles.json
npm run preview -- examples/isosceles.json --out output/preview
npm run render -- examples/isosceles.json --out output/final
```

以上命令可直接试跑。制作自己的视频时，将 `examples/isosceles.json` 换成讲稿路径，`--out` 指向作品的输出目录。讲稿和输出目录均支持相对路径或绝对路径。

`preview` 导出关键帧拼图。`render` 生成 `video.mp4`、`captions.srt`、`timeline.json` 和拼图。需要快速试片时给 `render` 加 `--scale 0.5` 或 `--scale 0.25`。同名输出会被覆盖，需要保留旧版时换一个输出目录。

## 可选配音

默认按字数估时，导出带字幕的无声视频。静音模式无需安装配音依赖。用户同意在线配音时，在 `preview` 和 `render` 中加 `--tts`，使用 Microsoft Edge 在线合成整篇讲稿。默认音色为云扬 `zh-CN-YunyangNeural`，语速 `+0%`。可加 `--voice zh-CN-YunyangNeural --rate=+10%` 调整。

配音预览和导出使用相同的 `--out` 目录、口播文本、音色和语速即可复用 `.tts-cache` 中的整条音轨和词时间戳。只修改板书、图形或高亮标记时也可复用。长稿可能由 `edge-tts` 内部分段传输。遇到 429 会等待后重试，持续失败时停止并报错。只分享成片和必要源稿。

首次使用 `--tts` 时，按系统选择一组命令安装依赖。若已设置 `VIDEO_PYTHON`，请用它指定的解释器执行 `-m pip install -r requirements.txt`。

**macOS 或 Linux**

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

**Windows PowerShell**

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

**配音示例**

```sh
npm run preview -- examples/isosceles.json --tts --out output/isosceles
npm run render -- examples/isosceles.json --tts --out output/isosceles
```

## 按需查阅

- [几何作图](references/geometry.md)、[函数动画](references/functions.md)、[公式排版](references/formulas.md)。
- [自定义场景与时间轴](references/timing.md)。只运行自己编写或已审阅的 TSX。语法和导入检查无法隔离任意代码。
- [作垂线](examples/geometry-construction.tsx) 用 `construct`、`compare` 两句，[动点与切线](examples/function-moving-point.tsx) 用 `curve`、`move`，[三角形变换](examples/triangle-transform.tsx) 用 `transform`。修改示例时同步更新台词 ID。
