# 《双城对弈》美术增补交付记录

[总览图](overview.jpg) 中，每张成品下方均附 50% 缩略图。前两排从左至右依次为原料、工坊、市政、科研，以及军备、商贸、行会、奇观。最下方为军势轨。

## 成品规格

| 文件 | 用途 | 画面主体 | 像素尺寸 | 实际字节数 |
| --- | --- | --- | ---: | ---: |
| [card-raw.webp](../../apps/web/public/assets/duel/card-raw.webp) | 原料 | 暖棕原木、浅石料与陶砖 | 180 × 120 | 7,258 |
| [card-crafted.webp](../../apps/web/public/assets/duel/card-crafted.webp) | 工坊 | 烟灰石案、天青琉璃瓶与系绳卷轴 | 180 × 120 | 6,630 |
| [card-civic.webp](../../apps/web/public/assets/duel/card-civic.webp) | 市政 | 青金蓝晴空、白石列柱与层阶 | 180 × 120 | 9,206 |
| [card-science.webp](../../apps/web/public/assets/duel/card-science.webp) | 科研 | 鼠尾草绿圆顶与黄铜浑天仪 | 180 × 120 | 8,258 |
| [card-military.webp](../../apps/web/public/assets/duel/card-military.webp) | 军备 | 赭红城垛、哨塔与素面青铜旗 | 180 × 120 | 5,448 |
| [card-commerce.webp](../../apps/web/public/assets/duel/card-commerce.webp) | 商贸 | 琥珀金拱廊、红白篷顶与海湾 | 180 × 120 | 7,760 |
| [card-guild.webp](../../apps/web/public/assets/duel/card-guild.webp) | 行会 | 绛紫拱门、石阶与一对黄铜灯钵 | 180 × 120 | 6,284 |
| [military-track.webp](../../apps/web/public/assets/duel/military-track.webp) | 军势轨 | 左端冷灰蓝海港、右端赤陶哨堡 | 960 × 120 | 11,336 |
| [wonder-bg.webp](../../apps/web/public/assets/duel/wonder-bg.webp) | 奇观 | 浅奶油晴空、海畔拱门与浅金石阶 | 240 × 120 | 3,848 |

九张 WebP 合计 66,028 字节。

## 定稿资产 SHA-256

| 文件 | 绘制前 | 导出后 | 核对 |
| --- | --- | --- | --- |
| `cover.jpg` | `b8ab0412aa5539b0fdc6a6c41eba5b374f6860a3301a4a9a265b033e33e72372` | `b8ab0412aa5539b0fdc6a6c41eba5b374f6860a3301a4a9a265b033e33e72372` | 一致 |
| `card-back.webp` | `370717ffc51c05ff00a09be195d5b694d09d8f17fedb5a0e36d23c8db4a11d04` | `370717ffc51c05ff00a09be195d5b694d09d8f17fedb5a0e36d23c8db4a11d04` | 一致 |

## 画面与红线自查

- 九张底图均用内置 imagegen 按独立场景提示重新绘制。配色与光照参照项目定稿图，未拼贴市售桌游图形或套用牌面版式。
- 逐张目视检查成品及半尺寸预览，均未见动物、人物、人脸、手部，也未见文字、数字、字母、罗马数字、印章或水印。工坊卷轴和军备旗面均为空白。
- 七类牌面在 90 × 60 像素预览中仍可凭主色和轮廓区分，科研牌的仪环与行会牌的双灯均可辨认。
- 军势轨中央 768 像素保留连续浅色石槽，仅有上下青铜边框与一道淡竖刻线，供前端叠加 19 个格位和标记。奇观底图的拱门与石阶集中在右侧和底部，上半部的大块浅色天空可承载深色文字。
- 本次只写入九张 WebP、总览 JPG 和本说明。未改动项目代码、开发服务或 npm 依赖。

<details>
<summary>绘制提示词原文</summary>

每张使用同一段风格要求，再接对应的场景描述。

Original full-bleed Mediterranean architectural miniature for a small illustrated board game window. Hand-painted opaque gouache poster, elegant simplified carved model, clear shape hierarchy, three or four broad planes, warm sunlight from upper left, matte shadows, soft chalk edges. Strong subject silhouette, restrained richness of pigment, no granular noise. Match warm limestone and muted bronze. No people, faces, hands, animals, birds even in sky, lettering, numbers, glyphs, inscriptions, seals or watermarks. No branded imagery or existing game layout. No framing, surrounding paper margins or interface.

- `card-raw.webp` — Landscape 3:2. Sunlit timber and stone yard. Low triangular stack of thick warm brown logs with pale round cut ends in the left foreground, two pale ashlar blocks beside a small stack of terracotta bricks to right. A massive simple post-and-lintel gateway behind casts a single diagonal umber shadow. Cream sky. Crop close, earthy warm browns.
- `card-crafted.webp` — Landscape 3:2. Quiet smoke-grey stone workshop. A single luminous translucent pale turquoise bulbous glass vase with a narrow neck on the left third of a long grey limestone workbench; on the right, two parchment scrolls rolled tight, tied with plain ochre cord. Smoky blue-grey plaster wall, soft angular patch of daylight. Close, airy still life. Blank scrolls.
- `card-civic.webp` — Landscape 3:2. Brilliant lapis blue Mediterranean sky, an open white marble pavilion with flat lintel roof and four graceful columns, seen from a slightly low three-quarter view, up broad shallow tiers of a quiet public square. Sunlit warm-white planes against deep clean blue shade. Heroic simple silhouette.
- `card-science.webp` — Landscape 3:2. Observatory of sage-green and warm ivory stone, small simple sage dome over a round rotunda on left rear, an open semicircular terrace in foreground. A delicate but legible uninscribed brass armillary sphere, three elegant intersecting rings mounted on a stone pedestal, near centre toward right, silhouetted against a pale sage sky. Emerald shadows.
- `card-military.webp` — Landscape 3:2. A strong square watchtower and low crenellated rampart of sun-warmed burnt sienna and terracotta sandstone. A single unmarked plain matte bronze pennant fixed beside the tower, contrasting with a muted apricot sky. Stark clear architectural silhouette, deep red shade.
- `card-commerce.webp` — Landscape 3:2. An amber honey-coloured coastal market loggia: broad golden stone arches at left catching late sun, a single bold alternating muted red and ivory striped canvas awning extending into the centre, open right third with a pale placid sea and a distant headland. Clean spacious silhouette.
- `card-guild.webp` — Landscape 3:2. One monumental plain recessed plum-purple archway and broad violet marble steps ascending to it. On either side, two small matching brass bowl lamps, each with one small warm flame, amber rims visible against plum shadow. Deep mulberry stone walls, a few antique gold highlights, gentle sunlit pale mauve sky. No ornate relief.
- `military-track.webp` — Orthographic overhead view of a long perfectly horizontal flat inlaid playing surface on pale parchment. This will be cropped to an extremely wide 8:1 artwork. Compose the ENTIRE strip inside the middle horizontal band of the canvas taking exactly one eighth of its width in height; leave blank parchment above and below it. A pale cream smooth limestone channel running almost edge-to-edge with two thin straight parallel symmetric brushed bronze edge inlays above and below. The middle 80 percent is absolutely plain light ivory with just one faint vertical centre seam. At the far left end only a tiny cool grey-blue limestone harbour wall bas-relief silhouette; at far right end only a tiny warm terracotta sandstone outpost bas-relief silhouette. Compact painted pictorial end-caps, no game tokens, tick marks, dividers or slots. All silhouettes contained within the shallow strip. Front parallel flat geometry, no perspective, no lettering or decorative symbols.
- `wonder-bg.webp` — Wide 2:1 landscape background. A tranquil monumental seaside terrace of ivory marble and pale honey-gold stone steps, at lower right a simple monumental sculptural open arch in the coastal sunlight. The entire upper 55 percent should be open, extremely pale, nearly flat parchment-tinted sky for dark interface text. Low-contrast, soft, serene distant pale aqua sea horizon in lower third. Foreground steps and terraces give a distinct, graceful stepped silhouette across the bottom quarter; architectural interest concentrated in lower-right corner. Elegant luminous minimalist painted scene.

</details>
