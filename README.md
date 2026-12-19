# math-video · 数学讲题动画

把题目发给 AI，再说一句你想让学生看清哪一步。比如「让点 P 换到另一段弧上，看角度怎么变」。AI 负责解题、写讲稿和安排动画，`math-video` 在电脑上把动态图形、分步板书和中文字幕合成横屏 MP4。

这是「数学放映室」制作二维讲题动画用的 Skill。它不绑定 GPT。请使用能安装 Skill、读写本地文件并运行命令的 AI 助手。

## 两种安装方式，选一种就好

### 方式一 · 让 AI 从 GitHub 安装

如果你的 AI 助手支持从 GitHub 安装 Skill，把下面这段话发给它。

```text
请从 https://github.com/aidemeng/math-video 安装 math-video 这个 Skill。
SKILL.md 在仓库根目录，请连同配套文件一起安装。
按 SKILL.md 检查环境、安装依赖，再用内置的圆周角例题生成一张预览图，告诉我保存在哪里。
```

### 方式二 · 导入本地 ZIP 包

[下载 math-video.zip](https://github.com/aidemeng/math-video/releases/latest/download/math-video.zip)。如果打不开 GitHub，可以在小红书找「数学放映室」要同一份 ZIP 包。

以 [WorkBuddy 电脑版](https://www.workbuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills-Market) 为例，进入 **技能 → 添加技能 → 上传技能**，选择 `math-video.zip`。导入后在对话框输入 `/`，选中 `math-video`，再发送题目。首次使用可以让 AI 按技能说明检查环境、安装依赖。

## 试做一道圆周角题

```text
请用 math-video 做一段约 30 秒的讲题动画，带中文字幕。

在圆 O 中，A、B 是圆上两点，∠AOB = 100°。点 P 在圆上，且不与 A、B 重合。∠APB 可能是多少度？

学生容易漏掉第二种情况。请先让 P 在优弧 AB 上移动，再换到劣弧 AB 上移动。
每次都把 ∠APB 所对的弧标亮，最后并排比较两种情况。请导出 MP4 和字幕文件。
```

可以用 **50° 和 130°** 这两个结果核对成片。换自己的题时，可以直接粘贴题目，或在支持看图的助手里上传已遮去个人信息的截图。

默认生成带字幕的静音视频。想加配音时，告诉 AI「我同意把这段口播文字发给微软在线合成，请加中文配音」。启用 `--tts` 后，[edge-tts](https://pypi.org/project/edge-tts/7.2.8/) 会发送口播文字。发题前请去掉学生姓名、学校、学号等信息。分享时只发需要的成片或讲稿，保留在本机的 `.tts-cache` 包含配音和逐词时间戳。

## 运行环境与例题

首次安装依赖和下载渲染浏览器需要联网。请准备 Node.js 22.12 及以上版本（推荐 24）、npm、Python 3.10 及以上版本和中文字体。ZIP 包内含技能源码，依赖需要在本机安装。

想手动试跑时，在 `SKILL.md` 所在目录依次安装依赖、检查讲稿、导出内置例题的缩小版视频。

```sh
npm ci --no-audit --no-fund
npm run check -- examples/inscribed-angle.json
npm run render -- examples/inscribed-angle.json --scale 0.5 --out output/circle
```

打开 `output/circle/video.mp4` 查看结果。同目录还有字幕、关键帧预览和时间轴。去掉 `--scale 0.5` 可导出 1920 × 1080、30 fps 的视频。

- [等腰三角形证明](examples/isosceles.json)和[圆周角动点](examples/inscribed-angle.json)是可直接试跑的完整讲稿。内置圆周角例题的圆心角为 120°，练习同弧所对的圆周角为什么不变。
- [作垂线](examples/geometry-construction.tsx)、[函数动点与切线](examples/function-moving-point.tsx)、[三角形变换](examples/triangle-transform.tsx)是供自定义场景参考的代码片段。只运行自己编写或已审阅的场景代码。
- [完整操作与配音设置](SKILL.md) · [讲稿格式](references/plan.md) · [场景与时间轴](references/timing.md)

## 许可

本仓库原创内容采用 [MIT 许可证](LICENSE)。第三方依赖和服务各自适用其条款，使用 Remotion 前请查看[官方许可说明](https://www.remotion.dev/license)。
