# 德州扑克美术交付记录

[查看评审总览](overview.jpg)。左栏为原尺寸封面，右栏为邀请卡叠字效果与空桌缩略图。底部绿呢条按 1∶1 像素排入牌背、庄家钮和三色筹码。

## 文件规格

容量按实际文件字节核验，1 KB 按 1,000 字节计。

| 文件 | 用途 | 像素 | 字节数 | 字节上限 |
|---|---|---:|---:|---:|
| [cover.jpg](cover.jpg) | 游戏封面 | 960 × 640 | 164,400 | 170,000 |
| [table-felt.webp](table-felt.webp) | 正俯视牌桌 | 1200 × 800 | 159,810 | 160,000 |
| [card-back.webp](card-back.webp) | 扑克牌背 | 240 × 336 | 27,302 | 28,000 |
| [dealer-btn.webp](dealer-btn.webp) | 庄家钮 | 128 × 128 | 7,936 | 12,000 |
| [chip-red.webp](chip-red.webp) | 朱红筹码 | 128 × 128 | 7,706 | 12,000 |
| [chip-blue.webp](chip-blue.webp) | 靛蓝筹码 | 128 × 128 | 7,756 | 12,000 |
| [chip-gold.webp](chip-gold.webp) | 琥珀金筹码 | 128 × 128 | 7,994 | 12,000 |
| [overview.jpg](overview.jpg) | 评审总览 | 1544 × 1296 | 538,292 | — |

四枚配件均保留透明通道。以透明度至少 50% 的像素测量，主体包围框依次为庄家钮 112 × 112、朱红筹码 112 × 112、靛蓝筹码 112 × 112、琥珀金筹码 112 × 112 像素，均居中。

## 出图提示词

七张原画分别使用内置 ImageGen 生成。每次输入为下列对应素材的提示词加上同一段公共后缀。四枚配件使用透明背景生成。

### 公共后缀

> Original tabletop artwork. Traditional opaque gouache with visible dry-brushed pigment, warm soft upper-left light, friendly lived-in living-room atmosphere. No words, letters, numbers, seals, signatures, watermarks, logos, existing commercial patterns, suits, people, hands, faces, animals, religious imagery or weapons. No photography, plastic CGI, neon or glitter.

### 游戏封面 · `cover.jpg`

> Landscape 3:2 oil and gouache still life for a Texas Hold'em game. Close view looking down at a 35-degree oblique angle, pine green wool baize fills the image. Warm curved walnut rail only along the far upper right, light from a domestic lamp outside the frame top left. Focus above and right of center: three staggered stacks of vermilion, deep indigo and amber clay chips with inlaid bands and entirely blank faces, two crossed ivory-edged cards both face DOWN with original fine burgundy and antique gold geometric lattice backs and very slightly curled corners, and a plain ivory dealer disc with a thin brass edge nestled against the stacks. Intimate tangible scale and lovely directional brushstrokes in the cloth. The entire lower-left third must be quiet dark pine green shadow free of objects for a white overlay. Group the objects as a single human-arranged still life, warm rich pigment and soft depth.

### 正俯视牌桌 · `table-felt.webp`

> Landscape 3:2. A perfectly centered, strictly bilaterally symmetric oval gaming table seen from directly overhead at 90 degrees, orthographic. True ellipse, not a racetrack. Its outer extremities nearly touch all four canvas edges. Sturdy dark walnut elliptical armrest with restrained warm highlights and subtle brushed woodgrain. Outside the ellipse corners are quiet dark brown wood. Inside, very spacious uninterrupted deep pine green wool felt, center around #18523C, shadow near rim #0E3426. Subtle dry-brushed felt nap, tiny wool fibers. Precisely one continuous extremely fine muted antique-gold ellipse inset just inside green edge. Empty playing area for UI overlays. No cards, chips, buttons, seating markers, circles, furnishings or items of any kind. Both axes of the ellipse aligned to canvas.

### 扑克牌背 · `card-back.webp`

> Vertical 5:7 aspect. A full bleed, flat scan of a single original vintage playing card BACK. Straight on with no perspective, fill entire canvas exactly with card surface, no surrounding table or scene, narrow soft ivory margin on all four sides. Rich dark burgundy ground, fine cream-gold diamond lattice, antique engraved botanical scroll ornaments with exact two-way rotational symmetry. Make lattice and open scrolling leaves readable at 240 by 336 pixels. Dry brushed gouache over a letterpress-style print, muted ink, carefully spaced harmonious ornament. Pure abstract decoration, no medallion initials or pictorial figures.

### 庄家钮 · `dealer-btn.webp`

> Square game sprite on true transparent background. One smooth warm ivory round dealer disc, centered at 88% of image diameter, straight overhead 90 degrees, perfectly circular, thin dimensional handpainted edge. Ringed with two fine antique brass lines and evenly spaced tiny brass dots between them close to its outer edge. Generous completely blank warm ivory center for a future UI letter. Barely visible ivory gouache pigment and soft top light. Crisp silhouette, no cast shadow outside disc.

### 朱红筹码 · `chip-red.webp`

> Square game sprite on real transparent background. One round flat matte clay poker chip, perfectly circular when viewed straight down from 90 degrees, centered at 88% canvas diameter. Exactly SIX evenly spaced single broad rectangular inlays around the rim at clock positions 12, 2, 4, 6, 8 and 10. No other rim marks. One fine muted pale gold ring just inside the inlays, generous solid blank circular center for a future number. Tactile gouache around the edges, subtle pigments, crisp silhouette, no cast shadow outside the disc. Brick vermilion body, warm cream ivory inlays.

### 靛蓝筹码 · `chip-blue.webp`

> Square game sprite on real transparent background. One round flat matte clay poker chip, perfectly circular when viewed straight down from 90 degrees, centered at 88% canvas diameter. Exactly SIX evenly spaced single broad rectangular inlays around the rim at clock positions 12, 2, 4, 6, 8 and 10. No other rim marks. One fine muted pale gold ring just inside the inlays, generous solid blank circular center for a future number. Tactile gouache around the edges, subtle pigments, crisp silhouette, no cast shadow outside the disc. Deep indigo blue body, warm cream ivory inlays.

### 琥珀金筹码 · `chip-gold.webp`

> Square game sprite on real transparent background. One round flat matte clay poker chip, perfectly circular when viewed straight down from 90 degrees, centered at 88% canvas diameter. Exactly SIX evenly spaced single broad rectangular inlays around the rim at clock positions 12, 2, 4, 6, 8 and 10. No other rim marks. One fine muted pale gold ring just inside the inlays, generous solid blank circular center for a future number. Tactile gouache around the edges, subtle pigments, crisp silhouette, no cast shadow outside the disc. Amber ochre gold clay body, dark walnut brown inlays.

### 评审总览 · `overview.jpg`

总览直接排入交付文件。底色为 `#F7F3EC`，房间码用白字排在封面缩略图的左下暗部。底部衬布取自牌桌中央的毛呢，素材名称标在衬布下方。

## 红线自查

- [x] 七张素材均无文字、数字、字母及伪字。封面原图左下留出暗绿毛呢，只有总览中的邀请卡样张叠有白字「房间码 275 816」。
- [x] 无水印、印章、签名、品牌或商标。
- [x] 无人物、人脸、手或动物。
- [x] 无神像、宗教符号或武器。
- [x] 封面两张牌均以牌背朝上。七张素材均无扑克花色；牌背为菱格与卷草装饰。
- [x] 全套分别原创生成。站内既有素材仅供画风参考，未拼贴市售扑克、赌场图案或现成桌游标志。
- [x] 色面保留不透明水粉笔触和左上暖光。木框与黄铜边缘高光柔和，画面无霓虹、塑料光泽或赌城装饰。
- [x] 牌桌采用正俯视椭圆木框，绿呢内侧只有一圈细金线。无牌、筹码、庄家钮、座位圆圈或预绘界面。
- [x] 三色筹码各有六段边纹。朱红、靛蓝配奶油色，琥珀金配深棕色；内环以内均为素面。庄家钮为黄铜双细边与点饰，象牙白中心留空。
- [x] 逐件解码核验格式、尺寸和文件字节数。透明配件四角全透明，主体占比在 86%–90% 内。
- [x] 交付仅在本评审目录新增七张素材、总览和本说明。未改项目代码或公共素材，未操作开发服务器、安装依赖、提交或推送。
