# 讲稿格式

讲稿是 UTF-8 JSON。以[等腰三角形](../examples/isosceles.json)为普通作图模板，以[圆周角](../examples/inscribed-angle.json)为动点模板。字段与校验详见 [plan.ts](../scripts/plan.ts)。

## 章节与口播

- 根对象包含 `title`（最多 40 字）、可选 `source`（最多 60 字，题源或年级主题）和 `chapters`（3–12 章）。优先用一句简短的问题做片名。
- 每章有 `id`、`name`（最多 30 字）、`lines` 和 `steps`。首章 ID 为 `hook`，第二章为 `setup`，末章为 `ending`。中间章节按解题步骤命名。ID 用英文字母开头，后接字母、数字、下划线或连字符，最长 64 个字符。章节 ID 和台词 ID 各自全片唯一。
- `lines` 每章 1–8 句，每句写 `id` 和 `text`。建议每句 15–40 个汉字，一句对应一个教学动作。将公式改写成口语，关键词用 `**双星号**` 高亮。每句上限 160 字，全片上限 6000 字，估时或合成后超过 10 分钟要分片。
- `steps` 是右侧板书，必须提供数组，每章最多 6 步。按讲解顺序排列，每步用 `lineId` 绑定本章台词，再写短语 `text` 或公式 `latex`。同一步都有时优先呈现公式。KaTeX 不加美元符号，JSON 中反斜杠写两次，如 `{"lineId":"cut","latex":"\\angle BAD=\\angle CAD"}`。避免把整句台词再写一遍。
- `hook` 只放台词且 `steps` 为空、无图时显示片名。想直接从动画开场，给它加图形。每章独立显示，结尾需要保留图形时在 `ending` 重新定义。所有 `lineId` 均引用所在章。每章最多选一种画面。

## 左侧画面

**几何 `geometry`**　数学坐标向右、向上为正。模板自动等比缩放。颜色可选 `blue`、`green`、`yellow`、`red`。

| 字段 | 内容 |
|---|---|
| `points` | 2–24 个点，含 `id,x,y`，可选 `label,lineId`。坐标范围为 −1000 到 1000。 |
| `segments` | 最多 36 条线段，每项含 `a,b,lineId`，可选 `color`。 |
| `circles` | 最多 6 个圆，每项含 `center,radius,lineId`。无圆时填空数组。 |
| `constraints` | 1–40 条坐标约束。每个点至少参与一条。`distance` 用 `a,b,value`，`collinear` 用 `a,b,c`，`equal_distance`、`perpendicular`、`parallel` 用 `a,b,c,d`。圆需要一条从圆心到圆上点的半径距离约束。 |
| `marks` | 可选。`angle` 或 `rightAngle` 用 `a,v,b`，其中 `v` 为顶点。`equal` 或 `parallel` 用 `a,b` 和可选的 `count`（1 或 2）。每项带 `lineId`，可选 `color`。同组使用相同颜色和记号数量。 |
| `highlights` | 可选。`segment` 用 `a,b`，`triangle` 用 `a,b,c`。每项带 `lineId`，可选 `color`。只在该句高亮。 |

约束、记号、高亮用 `type` 指明类型。涉及的线段或三角形各边须在 `segments` 中定义。坐标约束用来核对作图精度，证明过程要从题设推得结论。

**函数 `plot`**　`coefficients` 为 `[a,b,c]`，表示 `y=ax²+bx+c`。提供 `xMin,xMax,yMin,yMax,lineId,points`。点必须在视窗内，默认在曲线上。垂足等辅助点标明 `"role":"auxiliary"`。可选 `segments` 连接已定义的点。

```json
{
  "coefficients": [1, -2, 0],
  "xMin": -2, "xMax": 4, "yMin": -2, "yMax": 5,
  "lineId": "curve",
  "points": [{"id":"V","x":1,"y":-1,"label":"顶点 V","lineId":"vertex"}]
}
```

**推理流程 `diagram`**　`nodes` 按顺序写 2–6 个含 `id,label,lineId` 的节点，标签最多 16 字。`edges` 写 1–8 个含 `from,to` 的连接，引用节点 ID。适合呈现条件、推理和结论的关系。

**动态场景 `customSceneFile`**　使用讲稿所在目录或子目录中可信的相对 `.tsx` 路径，或用 `customScene` 直接提供 TSX 源码。按[时间轴说明](timing.md)编写。动点、连线、标签和角度由同一组参数计算。检查运动的极值和边界情况。

## 诊断

`VIDEO_CUE_LINE_INVALID` 表示图形或板书引用了别章或不存在的台词。`GEOMETRY_CONSTRAINT_FAILED` 表示所写的坐标不满足声明的几何关系。`VIDEO_LATEX_INVALID` 包含章节和台词 ID。先修正对应内容再重跑 `check`。校验覆盖字段、已声明的坐标关系、公式语法和部分场景引用，解法正确性与画面可读性仍需单独检查。
