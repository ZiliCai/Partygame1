# 阿瓦隆圆桌场景交付说明

| 素材 | 实际像素 | 文件大小 | 画面 |
| --- | --- | ---: | --- |
| [table-scene.webp](../../apps/web/public/assets/avalon/table-scene.webp) | 1200 × 750 | 148,596 字节 | 日光照亮蜂蜜色石厅和彩窗。钴蓝与古金星纹沿桌缘环绕，中央只留浅色木纹。 |
| [table-scene-dusk.webp](../../apps/web/public/assets/avalon/table-scene-dusk.webp) | 1200 × 750 | 146,394 字节 | 同一视角下，彩窗转暗，绯红烛光照亮石柱和桌缘，中央木面保留暖亮的反光。 |

## 裁切与可读性

[总览图](overview.jpg) 从上到下呈现完整构图、343 像素宽的手机预览和 600 像素宽的桌面预览。16∶10 手机画幅可保留整张桌面。2∶1 桌面画幅从原图上下各裁去 75 像素，保留整个桌沿和中央安全区。

原图中的椭圆安全区以 (600, 375) 为中心，宽 768 像素、高 345 像素。两张成品的安全区内均只有木纹，道具、旗帜、烛火和蓝金镶边均在区外。逐图目检未见人物、动物纹饰、文字、数字或水印。

总览底排以半透明椭圆标出安全区。五枚深色圆章直径各占图宽的 7.5%，上下两行短条模拟文字，底部五点模拟流局记录。对解码后的 WebP 逐像素检查，以示意前景色 `#302429` 对照原图安全区的相对亮度，最低对比度为日景 **5.76∶1**、暮色 **4.62∶1**。这两个数值取自未加半透明标记的底图。

<details>
<summary>绘制方式与提示词原文</summary>

使用内置 imagegen 原创绘制日景，并以日景为输入进行暮色光照编辑。

**日景**

Paint a new, original, full-bleed landscape 16:10 illustration for an Arthurian round-table game. Traditional warm storybook watercolor and gouache on fine-grained paper, richly painted honey limestone, lapis and worn old gold, crimson, nuanced loose pigment edges and hand-laid highlights. Camera looking down about 35 degrees from in front. The enormous circular council tabletop in perspective forms a very wide ellipse centered at the exact image center, filling about 93% width and 65% height. The focal point is the atmosphere around this tabletop: a rich structural oak edge with narrow cobalt enamel marquetry and recurring small antique gold stars and lozenges, polygonally turned table supports. Across the ENTIRE center of this ellipse is a wide completely bare, pale biscuit-gold maple or parchment marquetry surface, delicate subtle warm wash and very faint close-toned wood figure. Reserve a centered 64%-of-image-width by 46%-of-image-height ellipse completely clear and evenly lit for later interface overlays. No central emblem, radial inlay, dividers, hard highlights or shadows on it. Above/around the far rim, show a compressed but atmospheric stone council chamber with tall slender stained glass lancets (strictly geometric blue and honey glass) over an angled side aisle, quietly luminous daytime light, two modest fabric banners of indigo and garnet displaying only gold stars/thorns. A few empty wood chairs with simple angular backs. Add an asymmetrical cluster of small candles on a wall bracket or peripheral side stand, only outside table. Slightly shady corners. Natural perspective, visible pigment and finely observed materials like a hand-painted medieval legend; no vectors, modern rendering or framing. Strictly no people, animals, birds, faces, figurative sculptures, animal-shaped heraldry, letters, numerals, runes, text or watermark anywhere. No interface components. All ornaments are strictly geometric or botanical. Compose to survive clipping the top and bottom 10% on desktop.

**暮色**

Lighting-weather edit, locked plate. Relight the provided Arthurian round table artwork for late dusk, the tense final council. EXACTLY preserve its camera, framing, table ellipse and silhouette, scale, blue-and-gold star inlay, every piece of furniture, banners and architecture. Change the light only. Let the stone hall darken into wine, plum and deep muted garnet shadow; extinguish the daylight in the glass so panes are subdued smoky blue and burgundy. The existing candles glow with small amber flames in deep scarlet ambient light; restrained warm bounce on wood and stone. Keep the full central 64%-wide, 46%-high ellipse a uniformly light, legible muted peach-gold parchment wood, with quiet diffuse candle illumination and no bright streaks or hard shadows. Centre must remain sufficiently pale for small dark lettering to overlay later. Dusk should feel dramatic from the peripheral shadows, not from a dark desktop. Retain same original warm watercolor/gouache pigments and the extremely subtle tabletop grain. No new objects, people, animals, symbols, lettering, numbers, watermarks or UI marks. Same full-bleed 16:10 landscape format.

</details>
