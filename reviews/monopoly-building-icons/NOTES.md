# 地产强手 · 建筑标志

| 成品 | 尺寸 | 文件大小 | 棋盘预览 |
| --- | --- | ---: | --- |
| [小屋](../../apps/web/public/assets/monopoly/house.webp) | 160 × 160 px | 9,606 字节 | 16 px，四栋并排 |
| [酒店](../../apps/web/public/assets/monopoly/hotel.webp) | 160 × 160 px | 9,254 字节 | 24 px，单座 |

[总览图](overview.jpg)使用奶油底色 `#f6ecd6`。上排按原尺寸显示，中排按棋盘尺寸显示，底部将同一组图标叠在南京 `map-base.webp` 的局部上。

## 成品自查

- 小屋为一层，绿色坡顶下有一扇拱门和一扇侧窗。酒店为三层，红顶下有两排窗，入口有红色雨棚。两张图都缩至 16 px 时，仍可通过屋顶颜色和建筑宽高区分。
- 两座建筑均为略俯视的四分之三视角，左上受光，墙脚带有淡接触阴影。建筑按原比例居中，较长一轴两端各留 12 px 透明边，较短一轴随建筑轮廓多留空。
- 已重新解码两份 WebP，核对像素尺寸、透明通道与文件字节数。
- 逐张检查了屋顶、墙面和入口。两张图中均无文字、数字、字母、招牌、旗帜、人物、动物或品牌标记。屋檐为直线，屋顶使用绿、红两色，可供南京与希腊地图共用。

## 生成提示词

使用内置 imagegen，透明背景。以下为两次生成使用的完整提示词。

### 小屋

> Make one isolated board-game building counter, square canvas, transparent background. Warm hand-painted gouache with subtle colored-pencil edges, like a tiny carved wooden building in a storybook map. Slightly elevated three-quarter orthographic view, entrance facade facing left of viewer, right side visible, light from upper left. Chunky continuous silhouette, rounded edges, few large shapes with warm dark edge definition. Center with comfortable transparent margins, faint compact oval contact shadow under footprint. No base tile, scenery, garden, text, letters, numbers, sign, banner, flag, people, animals or brand. Geographically neutral architecture, plain straight eaves, no blue roof. A single squat one-story cottage. Give it a bold saturated leafy green pitched gable roof with a few broad tile courses, a sunny cream gable-end facade with one honey-brown arched door, and just one small deep teal window on the side wall. Simple and charming with a roof broad enough to read at 16 pixels. No chimney.

### 酒店

> Make one isolated board-game building counter, square canvas, transparent background. Warm hand-painted gouache with subtle colored-pencil edges, like a tiny carved wooden building in a storybook map. Slightly elevated three-quarter orthographic view, entrance facade facing left of viewer, right side visible, light from upper left. Chunky continuous silhouette, rounded edges, few large shapes with warm dark edge definition. Center with comfortable transparent margins, faint compact oval contact shadow under footprint. No base tile, scenery, garden, text, letters, numbers, sign, banner, flag, people, animals or brand. Geographically neutral architecture, plain straight eaves, no blue roof. A single tall compact three-story toy hotel, with a saturated vermilion red hipped roof, warm cream walls, two tidy upper rows of bold dark teal windows, and a projecting solid red entrance awning over a dark doorway. Let the upper rows and the small canopy read clearly at 24 pixels. Taller than wide, ample wall area, plain roof without dormers or chimneys.
