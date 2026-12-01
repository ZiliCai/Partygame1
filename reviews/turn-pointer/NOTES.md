# 回合行动指针

《德州扑克》与《干瞪眼》共用一枚鎏金指针。长尖端为指向端，扇形短尾为配重端，红宝石铆钉位于画布中心。

| 文件 | 画布 | 主体高度¹ |
| --- | --- | --- |
| `turn-pointer.png` | 1400 × 1400，透明 PNG 源图 | 1130 px（80.7%） |
| `turn-pointer.webp` | 256 × 256，无损透明 WebP | 208 px（81.3%） |
| `turn-pointer@2x.webp` | 512 × 512，无损透明 WebP | 413 px（80.7%） |

¹ 按所有 Alpha 大于 0 的像素测量，含抗锯齿边缘。

**方向与旋转**　0° 时尖端朝 12 点。两档 WebP 的尖端和可见轮廓外接框均水平居中。前端使用 `transform-origin: 50% 50%`，顺时针旋转 90° 时尖端朝右，铆钉保持原位。

**透明检查**　逐像素检查了源图及两档 WebP。主体各为单一连通轮廓，外围及四角的 Alpha 为 0，全透明像素的 RGB 均为 0。已在 `overview.jpg` 的深松绿（#143D2C）、深孔雀靛青（#163748）和深色棋盘格上复核 0°、45°、90°、180°，边缘未见白边、灰边或残晕。

<details>
<summary>内置 ImageGen 绘制提示词</summary>

Use case: stylized-concept. Paint ONE precious antique brass and warm gilt compass needle, a shared tabletop turn indicator, isolated on real alpha transparency. Straight-on orthographic plan view. Square composition. A single elongated kite-shaped north-pointing arrowhead, absolutely upright, mirror-symmetric outline about the exact vertical centerline. Single decisive sharp apex at twelve o'clock. Distinct broad shoulders that taper to a short sculpted BLUNT scalloped fan tail. Long north blade, no second south point. Width about 38% of total object height. Central spine with broad antique champagne-gold facet on the left and rich honey-brass facet on the right; restrained engraved acanthus/fluted feather pattern, confidently hand-painted in small strokes of gouache, select the important details so form reads at small UI size. A small round cabochon amber/russet ruby rivet in a golden bezel at the centerline. Fine dark umber-gold edge, soft warm painted highlights, slightly worn patina, elegant old card-parlor illustration akin to a hand-painted black silk top hat with russet ribbon and brass buckle. Fill about 82 percent of square height. Crisp contained silhouette. No lettering, numbers, compass rose, circle around object, dial, frame, pedestal, card, table, background, glow, shadow outside outline, extra objects, photorealism, plastic 3D or flat vector.

</details>
