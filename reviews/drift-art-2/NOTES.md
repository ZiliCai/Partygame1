# 《雾海孤舟》航程条与属性图标
     
[总览图](overview.jpg) 含桌面与手机航程条、两种底色下的八项属性，以及玩家卡数值示例。按原始像素查看可核对 20 px 与 16 px 的效果。

## 成品

素材目录为 `apps/web/public/assets/drift/`。字节数取自最终 WebP 文件。

| 文件 | 尺寸（px） | 字节数（B） | 背景 | 画面 |
| --- | ---: | ---: | --- | --- |
| `track-boat.webp` | 192 × 128 | 14,440 | 透明 | 向右行进的木划艇，乘客、长桨与船底浅色浪花。 |
| `track-shore.webp` | 160 × 128 | 7,552 | 透明 | 沙滩与深色礁石托起小灯塔，灯室亮着暖黄光。 |
| `track-sea.webp` | 1200 × 56 | 27,760 | 不透明 | 深海蓝和雾青色的海面，横向浪脊上有几笔月色。 |
| `stat-strength.webp` | 128 × 128 | 6,868 | 透明 | 正面的握拳和短手腕，以暖肤色与锈红色塑造指节。 |
| `stat-stamina.webp` | 128 × 128 | 5,778 | 透明 | 饱满的珊瑚红心，左上受光。 |
| `stat-stamina-empty.webp` | 128 × 128 | 6,268 | 透明 | 与满体力心配对的浅灰色空壳，中心透明。 |
| `stat-hand.webp` | 128 × 128 | 5,536 | 透明 | 三张扇形展开的素面牌背，米黄底、深蓝边。 |
| `stat-helm.webp` | 128 × 128 | 9,058 | 透明 | 木制舵轮，黄铜轮毂与透空轮辐。 |
| `stat-love.webp` | 128 × 128 | 6,072 | 透明 | 玫红心形上绕着红绳，绳结与绳尾位于一侧。 |
| `stat-hate.webp` | 128 × 128 | 7,036 | 透明 | 从中央裂开的深紫色心形，裂面带暗紫微光。 |
| `stat-miles.webp` | 128 × 128 | 6,324 | 透明 | 深蓝色无字表盘、黄铜外圈与双色指针的航海罗盘。 |

## 验收记录

- 逐张解码检查了格式、尺寸与字节数。船和岸在 16,000 B 以内，海面在 30,000 B 以内，八张属性图标分别在 12,000 B 以内。
- 船、岸与属性图标均有透明通道，四边透明。属性图标按比例居中，长边约 112 px，在 128 px 画布上两端各留约 8 px。
- 海面使用不透明 RGB。用余弦权重融合首尾重叠段，再横向移位并对齐边缘颜色。解码后的左右边缘 56 对像素逐一相等。总览中两条轨道均跨过拼接处。
- 两个示例分别用 1000 × 56 px 和 340 × 56 px 的海面，叠加 12 格，船位于第 7 格中央，灯塔靠右。白底和奶油底各按 128、20、16 px 展示全套属性图标。玩家卡按 20 px 排出力量 5、三颗满心与一颗空心、手牌 3。
- 逐张目检素材，未见文字、字母、数字、额外符号、印章、水印、动物或兽纹。牌背素面，罗盘无字母与刻度数字。标注与玩家数值仅在总览的留白处出现。

## 生成提示词

使用内置 ImageGen。以下保留每张生成稿所用提示词。最终 WebP 经裁边、等比缩放和编码，海面另做横向接缝处理。

### `track-boat.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Wide icon, broadside side-view short weathered wooden shipwreck lifeboat. The raised pointed prow faces RIGHT; the stern on LEFT is low and blunt. Three small seated adult survivors wearing distinct muted navy, rust and ochre clothes, their heads and shoulders clearly separated above the gunwale. One holds a single long wooden oar angled down into the water. A tiny broken stroke of ivory foam hugs the hull. Compose squat and clear, to read at 36 pixels tall over a blue sea.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.

Precise object edit of this side-view rowboat for a very small game sprite. Retain the right-facing raised prow, blunt left stern, three passengers in blue, rust and ochre, single oar dipped into water, and the original warm gouache wood and cloth painting. Make the silhouette distinctly more compact and taller, like a very short dinghy: the entire boat with people should have a width to height ratio of about 1.65:1, almost filling a 3:2 landscape canvas. Crowd the three people a little closer from left to right, while keeping three distinct, larger head silhouettes. Have them sit upright with slightly taller torsos, use bigger simpler blocks of light to define the three heads and shoulders against dark blue seawater at 35px. The blade cuts through a little ivory splash along the hull. Absolutely transparent surroundings, no water patch, no lettering, symbols, animals or new objects; entire silhouette uncropped.
```

### `track-shore.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Landscape icon, a miniature isolated dark slate rocky outcrop with a little crescent of ochre sand along the left shoreline. One stout ivory lighthouse on the rocks, dark blue peaked lantern cap, warm yellow beacon clearly burning in lantern glass. Simple bold silhouette at 36px, no beams spreading into the distance.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.
```

### `track-sea.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Full bleed, opaque very wide horizontal swatch of ocean water only, designed for a repeating narrow 1200 x 56 px game track. Looking down at a dark sea at night. Fill all edges with the same quiet deep Prussian blue #12324A and muted mist-blue #1E5A7A field. Sparse gentle horizontal wave ridges of different lengths, subtle slivers of diluted lunar silver-blue. Keep both sides similarly lit. A few flowing brushmarks, subdued contrast. NO horizon, sky, land, boats, moon disc, grid or subject.
```

### `stat-strength.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Square game stat icon. A single warm tan clenched human fist facing us, knuckles across the top, fingers neatly curled into the palm and thumb folded across them, compact wrist cut short just below. Clearly indicate thumb and the curled fingers with large simple planes; warm rust-red contours in reflected light. Only the hand and short wrist.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.
```

### `stat-stamina.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Square game stat icon, a single symmetrical plump coral-red valentine-shaped heart, two rounded lobes, deep central notch, point straight down. Straight-on, height nearly equals width. Dense vermilion shading below and on right, one broad pale salmon gouache highlight on upper left. Smooth unadorned solid form with an absolutely simple outer contour.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.
```

### `stat-stamina-empty.webp`

```text
Precise object edit for the empty health state of the attached painted heart. Preserve the exact frontal outer silhouette, shape, symmetry, position and scale of this heart. Hollow it all the way through so the center is truly transparent like the exterior. Leave only a pale cool-gray gouache rim around the heart outline with one soft darker gray shadow along the inner lip. Rim width should be about 9% of total heart width and strong enough to survive at 16px. Keep the dimensional matte gouache shading of the original. No residual red, no extra objects, glyphs, lettering, numbers, watermark, animals or background. No cast shadow outside the shape.
```

### `stat-hand.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Square stat icon. Exactly three overlapping stiff playing cards with rounded corners, splayed in a wide fan to show clearly THREE separate tops. Each flat card back is entirely blank moonlight cream, framed with a thick deep navy-blue painted edge. Simple and tactile; literally plain cream faces, zero markings or corner indices.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.
```

### `stat-helm.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Square stat icon. A single circular timber ship steering wheel face-on, with exactly SIX bold wooden spokes radiating to six short rounded external handles. Open transparent gaps between spokes. Warm walnut, ochre lit edges, a single brass hub. Very sturdy rim and strong silhouette; favor broad readable shapes.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.
```

### `stat-love.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Square stat icon. A single symmetrical plush deep rose-pink heart, held by one clearly visible thick bright crimson cord wrapping diagonally across it. One chunky visible red cord knot just off the right edge with two short trailing ends sticking out to make a distinct silhouette at 16px. Large simple shapes, light scarlet edge on cord and dark maroon cord shadow contrasting against pink.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.
```

### `stat-hate.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Square stat icon. A single bitter dark plum-purple heart broken into two pieces by a wide, irregular, lightning-shaped fissure through the exact center from notch to bottom. The two halves closely paired but visibly separated. A hint of dim violet light on the faces inside the crack. Strong value contrast in the gap; violet-purple upper planes, aubergine shadows. Simple silhouette, straight-on view.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.
```

### `stat-miles.webp`

```text
Illustration-story asset for a maritime survival board game. Traditional hand-painted thick opaque gouache, like a vintage illustrated seafaring book. Broad sculptural planes picked out by a honey-colored light at upper left, inky blue-brown shadow, tactile drybrush edges. Restrained forms, a designed silhouette instantly readable at miniature size. Absolutely no lettering, numbers, symbols, logo, watermark, animals, animal motifs or decorative elements.
Square stat icon. A compact round antique brass pocket compass seen perfectly face-on, with small plain hanging loop at top. Thick golden brass bezel, perfectly blank matte midnight-blue dial. One bold and obvious two-ended physical compass needle crossing the pivot diagonally from lower left to upper right, ivory on one end and vermilion on the other. NO cardinal letters, ticks, numbers, compass rose, etched markings or design whatsoever. Readable as a navigation instrument at 16px.
 Transparent background. Show the complete isolated subject centered with clear breathing room on all sides, no ground, background, frame, sticker outline, or cast shadow outside the object.
```
