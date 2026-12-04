# 自然方舟 · 地图动物圆章与建筑徽章

[查看总览](overview.jpg)。以 100% 比例查看，可对照地图上的圆章和详情中的小徽章。

## 素材清单与逐图绘制提示

| 文件 | 像素尺寸 | 字节 | 圆底色 | 逐图绘制提示与画面 |
|---|---:|---:|---|---|
| [map-token-ring.webp](../../apps/web/public/assets/arknova/map-token-ring.webp) | 160 × 160 | 11,926 | 透明 | 浅蜂蜜色木环，内外两道细木边，左上受光，环面带少量顺纹。中心留空。 |
| [bld-enclosure.webp](../../apps/web/public/assets/arknova/bld-enclosure.webp) | 128 × 128 | 5,416 | `#7A5A2E` | 四根尖头木桩分立两侧，以双横杆连接。中间小门略低，留出一根斜撑。 |
| [bld-kiosk.webp](../../apps/web/public/assets/arknova/bld-kiosk.webp) | 128 × 128 | 7,076 | `#D9741A` | 矮摊亭，两条宽条纹落在波浪边遮阳篷上，篷下两根立柱支起柜台。 |
| [bld-pavilion.webp](../../apps/web/public/assets/arknova/bld-pavilion.webp) | 128 × 128 | 6,012 | `#3F8A70` | 舒展的尖顶凉亭，两根柱子撑起檐口，中间用短凳面和凳脚勾出长椅。 |
| [bld-petting-zoo.webp](../../apps/web/public/assets/arknova/bld-petting-zoo.webp) | 128 × 128 | 6,914 | `#B5527F` | 人字顶小谷仓，门洞中有交叉木撑，右侧接一小段矮栅栏。 |
| [bld-reptile-house.webp](../../apps/web/public/assets/arknova/bld-reptile-house.webp) | 128 × 128 | 7,004 | `#3E7A3B` | 宽而低的半圆温室，粗窗棂分出四块拱形玻璃，平底座向两端稍稍伸出。 |
| [bld-aviary.webp](../../apps/web/public/assets/arknova/bld-aviary.webp) | 128 × 128 | 7,108 | `#2E78A8` | 高穹顶网笼，顶端一颗圆钮。弧形竖杆与一道横箍相交，落在平底座上。 |
| [bld-unique.webp](../../apps/web/public/assets/arknova/bld-unique.webp) | 128 × 128 | 6,362 | `#6E4AA6` | 厚圆拱跨在两根石柱之间，柱脚向外展开。独立的五角星居于拱顶正上方。 |

## 木环透明边界实测

从最终 WebP 解码 alpha。画布左上边界为 (0, 0)，像素中心按 (x + 0.5, y + 0.5) 取样。透明蒙版上下、左右对称，圆心在 (80, 80)。脚本遍历全部像素，测得 **alpha > 0 的像素中心最小半径为 60.0375 px，最大半径为 75.9901 px**。

穿过圆心的两行像素（行号 79、80，从 0 计）均在列 4–19、140–155 有色。沿水平轴按像素边界量得**内半径 60 px、外半径 76 px、环宽 16 px**。半径小于 60 px 的孔内和大于 76 px 的环外，最大 alpha 均为 0。

## 绘制提示词与制作方式

**木环**使用内置 ImageGen 生成木面。原始提示词如下，最终将内外木边校准为同心圆，保留手绘木纹并导出无损透明 WebP。

> Original tabletop zoo map token. A single perfectly circular shallow turned maple wood picture ring seen directly from overhead, perfectly concentric and face-on, the center a fully transparent hole. On a square transparent canvas the ring outer diameter is 95% of the canvas and the hole diameter is 75% of the canvas. Narrow solid honey-cream wood rim, subtly rounded lip, warm matte opaque gouache, broad fields of pale biscuit maple and caramel ochre with a few delicate irregular natural wood grain sweeps, softly lit from upper left. One thin darker wooden contour at the outer edge and another at the inner edge. The wood should look simply painted and tactile like a hand-painted game token, distinct light and shade. No perspective tilt. No graphics, leaves, motifs, lettering, characters, nails, decoration, joinery, carvings or cast shadow. The central negative space is completely empty and transparent.

**七枚建筑徽章**沿用站内动物类别徽章的绘法。逐枚绘制原创建筑轮廓，以无损 WebP 保留指定底色。清单最后一栏是各枚的造型提示，共用绘制提示如下。

> 正视居中，实心彩色圆底，按清单指定色值平涂。外圈用稍深同色勾边，底缘稍厚，投影极淡。建筑以奶油白 #FFF7E6 概括，保留能说明用途的大块留空，轮廓在 18 px 仍能辨认。圆外透明。

## 预览与红线自查

- 总览底色为 `#FBFAF4`。上排以猎豹、虎、绵羊三张既有卡图（401、406、520）分别裁取头部，每张都展示 26、40、64 px 三档可见圆章直径。右侧使用 96 px 宽的已占用围栏六角格，居中叠放直径 50 px 的圆章。
- 下排保留八个文件的原始尺寸。底部两行按 18 px、28 px 画布宽度排列，先建筑、后动物。宠物园以屋脊和矮栅区别于兔耳，鸟舍以高穹顶和横箍区别于飞鸟，爬行馆以扁宽拱面区别于鸟舍。
- 逐张检查了八枚素材。画面只含木纹、建筑轮廓和指定五角星，均无文字、数字、字母、水印、人物、人脸、手、动物剪影、宗教符号、武器、品牌、扑克花色或现成桌游标志。总览里的动物来自项目已有卡牌和类别徽章。
