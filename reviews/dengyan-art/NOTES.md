# 干瞪眼美术交付记录

## 文件规格

| 文件 | 像素尺寸 | 格式 | 实际字节数 | 体积上限 |
| --- | --- | --- | ---: | ---: |
| cover.jpg | 960 × 640 | JPEG | 161425 | 170 KB |
| table-bg.webp | 1200 × 800 | WebP | 140936 | 160 KB |
| card-back.webp | 240 × 336 | WebP | 27488 | 28 KB |
| joker-big.webp | 240 × 336 | WebP | 13038 | 32 KB |
| joker-small.webp | 240 × 336 | WebP | 10644 | 32 KB |
| overview.jpg | 1784 × 704 | JPEG | 434979 | 未指定 |

体积按 1 KB = 1000 字节核验。总览采用 `#F7F3EC` 底色。左侧以原尺寸展示封面，右上为邀请卡与俯视桌面缩略图，右下按 1:1 像素并排展示牌背、大王和小王。白字「房间码 275 816」仅叠在邀请卡预览上。

## 逐图红线自查

表内依次检查字形（文字、字母、数字、水印、签名）、人物及动物（含脸和手）、禁用符号（扑克花色、宗教符号、武器、商标），并核对物件与构图。

| 文件 | 字形 | 人物及动物 | 禁用符号 | 画面复核 |
| --- | --- | --- | --- | --- |
| cover.jpg | 无 | 无 | 无 | 靛青呢面与右上樱桃木桌沿，牌堆及前方四张散牌均露牌背。右上点缀青瓷茶杯，左下暗部可读白字。 |
| table-bg.webp | 无 | 无 | 无 | 正俯视椭圆木框、内侧单圈细金线，桌面内无牌、筹码和座位标记。 |
| card-back.webp | 无 | 无 | 无 | 象牙窄边围住靛青金纹，菱格为交叉线纹。上下半幅以 180° 旋转对应。 |
| joker-big.webp | 无 | 无 | 无 | 三叉朱红鎏金帽，每叉一铃，背后为金色太阳与短射线。四边留出纸底。 |
| joker-small.webp | 无 | 无 | 无 | 双叉靛蓝月银帽，每叉一铃，背后为银蓝新月与四尖小星。四边留出纸底。 |
| overview.jpg | 仅指定房间码 | 无 | 无 | 叠字只用于邀请卡示意。其余区域直接取自交付素材。 |

五张原画均采用哑光水粉质感，目视未见霓虹或塑料渲染感。将两张王牌各缩至 48 像素宽复核，仍可从帽形与日月配色区分大小王。

## 生成提示词

使用内置 imagegen 逐张生成。每张的完整提示词由以下共用段和对应的逐图段依次组成。

**共用段**

> Use case: illustration-story. Traditional opaque gouache, softly broken bristle marks and warm pigments, matte surfaces, restrained cream highlights, gentle upper-left light. Absolutely zero text, letters, numerals, signatures, watermarks, playing-card suit pips, logos, people, faces, body parts, hands, animals, religious signs or weapons. No 3D render or neon.

### cover.jpg

> Landscape 3:2 close-cropped editorial still life for a cozy Chinese living-room card game. About 35 degree overhead oblique view. Center-right slightly high, a tidy thick deck, small irregular steps along its ivory edges. Four or five separate cards overlap in a natural fan before the deck, one corner curling slightly. EVERY card is face DOWN, backs matching: deep indigo with thin warm-gold interlaced diagonal lattice and paired cloud scrolls, ivory edges. A glimpse of a plain celadon tea cup behind deck upper right. Deep indigo peacock wool felt, narrow sweep of warm cherrywood table rim barely peeking in upper right only. Warm lamplight from upper left. Give bottom left a full third of frame width by quarter of height of empty, quiet, dark felt. Tactile painted wool, card stock and ceramic. Clear bold still-life composition. No chips, dice or background furniture.

### table-bg.webp

> Landscape 3:2 full bleed game background. Perfectly centered symmetrical 90-degree overhead orthographic view of a single large horizontal elliptical card table. Its outer ellipse nearly touches each edge of canvas, four corners dark brown wood grain. Substantial continuous caramel cherrywood oval armrest with gently painted grain running along circumference; inside rim one very fine continuous matte warm gold elliptical line on the cloth. Center field very calm, broad uninterrupted deep peacock indigo wool felt centered around #1E4658 with subtle drybrush weave naturally darkening toward #112B38 edges. Main field wide and uncluttered. Perfect bilateral symmetry of oval geometry in both axes. No cards, objects, chips, seat markers, ornaments or other rings.

### card-back.webp

> Portrait 5:7. Single vintage card BACK as an edge-to-edge flat print, rectangle occupies the entire image. Uniform narrow ivory cream outer margin on all four edges. Dark indigo #173B52 panel. Finely block-printed warm gold and cream geometric artwork in exact 180-degree rotational symmetry. Thin diagonal lattice woven around mirrored pairs of elegant abstract curling cloud ribbons, all four corners coordinated, top identical to inverted bottom. Use open lattice lines only, no filled lozenge or suit-like symbol. Tactile matte gouache-printed fine pigment edges. No perspective, no shadow surrounding the card, no display mockup.

### joker-big.webp

> Portrait 5:7 edge-to-edge softly textured nearly white cream #FFFDF7 paper. Centered isolated illustration in middle 72% of canvas width and height, generous clean blank space on ALL four sides. One empty whimsical jester HAT, clear bold silhouette, exactly THREE distinct floppy pointed vermilion and gold fabric tips, each with ONE round gold bell at its end (three bells total). Finely brushed cloth folds and narrow gold hem. A simple ochre sun disk with sparse short warm golden rays directly behind it like a vintage printed sunburst, no features on sun. Small-size legibility at 48px. No additional objects, no head, no mannequin, no border. Painted softly with deliberate edges, charming festive object still life.

### joker-small.webp

> Portrait 5:7 edge-to-edge softly textured nearly white cream #FFFDF7 paper. Centered isolated illustration inside middle 72% of canvas width and height, generous clean blank margins on ALL sides. One empty playful jester HAT, distinct deep indigo cloth with moon-silver band. Exactly TWO floppy pointed tips, each suspending ONE small round silver-white bell (two bells total). Clear simple silhouette and tactile softly brushed cloth folds. Behind the hat offset slightly high to one side a simple large pale icy blue-silver crescent moon, with two or three tiny four-point twinkle stars; no five-pointed stars. Moon has no features. No head or mannequin, no border. Designed for 48px legibility, graceful cool night counterpart to a red-and-gold sun hat.

### overview.jpg

使用最终导出的五个文件排版。邀请卡采用封面缩略图，左下角叠加指定白字。总览未另行生图。
