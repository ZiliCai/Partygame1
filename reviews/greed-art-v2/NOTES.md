# 《贪心秘境》陷阱与决策按钮美术

## 文件清单

九张 WebP 均在 `apps/web/public/assets/greed/`。字节数取自最终文件。

| 文件 | 像素 | 字节数 | 画面 |
| --- | ---: | ---: | --- |
| `icon-hazard-boulder.webp` | 128 × 128 | 7,542 | 赭褐色圆砂岩上有一条深裂纹，左后方的碎石和短尘迹交代滚动方向。 |
| `icon-hazard-arrows.webp` | 128 × 128 | 7,698 | 两支暗红箭杆交叉，古铜三角箭头与几何形箭羽构成清晰的四个端点。 |
| `icon-hazard-lava.webp` | 128 × 128 | 6,658 | 黑曜石地砖的顶面和侧面被同一条橙红裂隙劈开，裂口中央亮黄，上方有零星火星。 |
| `icon-hazard-mist.webp` | 128 × 128 | 7,224 | 矮古铜香炉的宽口托住一团亮紫烟雾，炉腹带有裂纹。 |
| `icon-hazard-abyss.webp` | 128 × 128 | 7,078 | 砂岩桥的两段残面隔缝相望，断口下方透出青蓝冷光。 |
| `icon-explore.webp` | 128 × 128 | 5,294 | 古铜火把上托着明黄色火芯和橙色外焰。 |
| `icon-retreat.webp` | 128 × 128 | 5,736 | 青绿三角帐篷敞开入口，门前的小簇篝火作暖色点缀。 |
| `btn-explore.webp` | 640 × 200 | 15,906 | 右侧壁炬照出层层砂岩通道，尽头的青碧宝石与近处火光呼应。 |
| `btn-retreat.webp` | 640 × 200 | 20,948 | 右侧帐篷、篝火和装着宝石的木箱聚在洞口，背后是青绿色暮景。 |

## 验收

[总览图](overview.jpg) 采用奶油色底（`#fffaf0`）。上排逐项对照陷阱卡面与三档图标，下排按决策配对展示按钮原图、图标与叠字示意。用图片查看器按 100% 比例打开，即可查看实际像素尺寸。

- 七张图标均含透明通道。每张图标最长边的两端各留约 8 px 全透明边距，较短边自然增加留白。128、28、24 和 22 px 已在奶油底上目视检查。
- 两张按钮底图均为 640 × 200 的不透明 RGB 图，画面铺满四边。白字只出现在校样中的 170 × 52 示意上。
- 对导出的 WebP 解码后，逐像素计算左侧 352 列的 sRGB 相对亮度。下表采用纯白文字与最亮背景像素计算最低对比度。

| 底图 | 左侧区域 RGB 各通道中位数 | 最低白字对比度 |
| --- | --- | ---: |
| `btn-explore.webp` | `#8b3c0b` | 4.82∶1 |
| `btn-retreat.webp` | `#0f5b56` | 6.41∶1 |

- 逐张目视检查九张素材，未见文字、数字、字母、符文、印章、水印、人物、脸、手、动物或兽纹。
- 原有九张美术的 SHA-256 与制作前一致。仅交付静态文件，未改动代码、开发服务器或依赖，未部署或推送。

## 生成提示词

使用内置 ImageGen 逐张生成。每次提示词由对应的主体段落、一个换行及该组的共用段落组成。图标启用透明背景，按钮使用不透明背景。

### 图标

**共用段落**

> Use case: stylized-concept. Original painted inventory icon for a sandstone ruin exploration board game. Single cohesive, generously sized central silhouette, readable at 22px. Rich opaque gouache, broad angular painted facets, a clear light plane and shadow plane, one crisp highlight, subtle grounded contact shadow directly below. No fine-grained noise. Square canvas with clear space around the complete object. True transparent background. No scene, disk, plaque, outline sticker, frame, letters, words, numbers, runes, sigils, seals, watermarks, people, faces, hands, animals or animal motifs.

**`icon-hazard-boulder.webp`**

> A heavy round sandstone boulder rolling rightward, identifiable as a single nearly circular ochre mass with a deep angular fracture. Warm orange lit facet along the upper left, rounded umber shadow. Just two or three trailing stone chips and a short brushed wisp of dust behind its lower left edge.

**`icon-hazard-arrows.webp`**

> Exactly two old bronze arrows crossed in a clearly separated X. Both point upwards on opposite diagonals. Large solid triangular bronze-gold arrowheads, stout dark oxblood shafts and angular burgundy-red metal fletchings. All four extremities legible. No bows or other components.

**`icon-hazard-lava.webp`**

> One chunk of black obsidian temple floor, a squat thick square slab in three-quarter view almost cleaved in half by one wide zigzag fissure full of flowing orange-red molten lava. One brilliant yellow core. Just two sparks. The cut front edge and top surface clearly visible.

**`icon-hazard-mist.webp`**

> One squat, cracked, handleless ancient bronze incense pot with a distinct wide lip and heavy tapered base. From its mouth rises a single broad billowing cloud of luminous vivid violet miasma, lilac highlight, dark plum underside; abstract smoke cloud with no figurative shapes.

**`icon-hazard-abyss.webp`**

> A miniature ruined sandstone bridge in three-quarter isometric view. Two facing blocky remnants of the SAME bridge deck reaching towards one another, a wide unmistakable jagged open gap between them. Strong indigo shade and icy cyan light from under the broken ends, muted warm sandstone top planes. Silhouette clearly shows a broken horizontal span, no surrounding ground.

**`icon-explore.webp`**

> A single handheld antique bronze torch angled gently to the upper right, simple tapered grip and broad bronze fire cup. A large bright asymmetric flame with saffron yellow center and amber orange outer tongue. Torch alone, suspended with no hand.

**`icon-retreat.webp`**

> A single compact teal-green triangular ridge tent in three-quarter view, with a clearly open dark triangular doorway. A very small golden campfire of two logs and one bright orange flame snug at the threshold. Strong teal silhouette. No other campsite equipment.

### 按钮底图

**共用段落**

> Use case: illustration-story. Original hand-painted adventure board game illustration. Panoramic button background at 3.2:1, full bleed with square corners. Keep the entire scene legible in a shallow horizontal strip. A single continuous painting, subtly brushed gouache planes, strong shapes, restrained texture, rich atmospheric lighting, big forms that read at 170x52. Right side contains all focal subjects and bright areas. Left 55% has very low contrast and ample dark quiet space for white text to be added later. No text in image, no border, letters, numbers, runes, seals, watermarks, people, faces, hands, animals or animal motifs.

**`btn-explore.webp`**

> Warm amber and caramel sandstone temple passage leading inward, a single large wall-mounted bronze torch on the far right lighting the worn block faces, a small vivid turquoise crystal glimmer at the distant portal. Place BOTH the portal and brazier in the rightmost 45 percent. Sidelit ochre stairs lead the eye toward the vanishing point at 75% width. Left 55 percent gently darkens into an almost smooth shadowed burnt umber wall near #92400e.

**`btn-retreat.webp`**

> A safe expedition camp just outside a sandstone cave at deep emerald-green dusk. Cluster a small teal ridge tent, a warm low campfire and an open wooden chest of turquoise and amber gems in the RIGHTMOST 45 percent, all close together and clearly legible. Behind the tent, the cool green twilight silhouettes of the cave mouth and distant hills. Left 55 percent softly falls away into a quiet nearly smooth deep teal cave wall near #115e59.
