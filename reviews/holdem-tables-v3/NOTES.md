# 德州扑克围桌底图

## 导出与留白实测

留白沿成品水平、垂直中轴量至木扶手外沿，投影计入地板。左右比例按画布宽度计算，上下比例按画布高度计算。手绘倒角与暗部交界取近似值。

| 成品 | 尺寸（px） | 字节数 | 左 | 右 | 上 | 下 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| table-desktop.webp | 1600 × 960 | 216,924 | 约 173 px（10.8%） | 约 173 px（10.8%） | 约 125 px（13.0%） | 约 125 px（13.0%） |
| table-mobile.webp | 900 × 1200 | 195,818 | 约 126 px（14.0%） | 约 126 px（14.0%） | 约 120 px（10.0%） | 约 119 px（9.9%） |
| overview.jpg | 1464 × 1224 | 434,360 | — | — | — | — |

两张成品桌心 32 × 32 px 区域的 RGB 三通道中位数均为 `#1B5B43`。桌心至扶手内缘的毛呢逐渐变深，木沿左上方受暖光。

## 八座对齐示意

总览以 `#F7F3EC` 为底。左列为电脑横桌，右列为手机竖桌。上排为成品，下排为同图叠加八个半透明虚线圆。下表给出示意圆心在各自 WebP 原图中的像素坐标，原点在左上角，自正上方顺时针排列。

| 画幅 | 八个圆心（x, y） |
| --- | --- |
| 横桌 | (800, 151) · (1190, 173) · (1394, 480) · (1188, 781) · (800, 802) · (411, 782) · (203, 480) · (409, 172) |
| 竖桌 | (450, 147) · (710, 294) · (750, 600) · (703, 902) · (450, 1050) · (198, 902) · (150, 600) · (191, 294) |

## 生成提示词

使用内置 ImageGen 生成横桌，再以横桌原画为图像参考生成竖桌。导出时依据木扶手外沿调整构图，并统一木色与毛呢色。

### 电脑横桌

> Single landscape 5:3 full-bleed board game background illustration, absolutely no text. Strict 90-degree orthographic overhead view of one complete freestanding solid walnut racetrack table on a quiet dark warm wood living room floor. Use this precise layout on a 1600 by 960 canvas: centered horizontal stadium outer bounds x176–1424, y125–835, perfectly semicircular left/right ends joined by two straight horizontal sections. An uninterrupted 52-pixel thick rich dark walnut armrest, with an understated upper-left warm light, softly rounded outer bevel, subtly raised inner edge, beautiful curved grain following the rail. Inset clean deep pine-green wool; near the rail #0E3526, center softly #1B5A42; subtle short dry-brushed weave and quiet uniform playing space. Just one extremely fine continuous muted old-gold stadium pinstripe immediately inside the wood. Outside, deep warm umber planked floor, grain and plank seams barely visible, calm corners, soft elliptical cast shadow under table, just enough visible depth. Refined hand-painted opaque gouache and oil on fine paper, tactile but restrained, unified broad tonal shapes. Strictly symmetric table geometry, centered in both directions. Completely empty, bare table, featureless floor except wood grain. No cards, chips, dealer buttons, seat circles, cup holders, holes, chairs, text, numbers, letters, symbols, logos, watermarks, people, hands, animals, neon, decorative corner motifs or other objects. One full scene, no border, labels or panels.

### 手机竖桌

> Make the portrait companion background for the supplied image. One tall 3:4 canvas. Same hand-painted opaque gouache, warm soft upper-left illumination, dark walnut, wool, soft cast shadow and muted warm floorboards. Recompose the whole scene in strict 90 degree plan view. One centered VERTICAL stadium table, semicircular short ends at top and bottom with perfectly straight parallel sides down left and right. On a conceptual 900 by 1200 canvas the outer table boundary is precisely x126 to 774 and y120 to 1080; leave generous floor completely visible on every side. Broad continuous carved solid walnut armrest 48 pixels wide all around with subtle bevel. Keep the same calm green wool felt, center pine #1B5A42 and edges #0E3526; extremely fine muted old-gold line following the wood/felt seam. Both wood and wool tangible with restrained hand-brushed grain. Quiet deep brown wooden floor in horizontal planks with subdued seams and an understated vignette, ample dark floor around all edges. Same tabletop seen from directly above, symmetric centered silhouette. Single clean functional game background, zero props. Absolutely no playing cards, chips, dealer buttons, circles or seat markers, cup holes, chairs, people, hands, animals, icons, suit symbols, text, letters, numbers, signature, logos, watermark, neon, other objects or UI.

## 红线自查

- 逐张检查两张 WebP。画面仅含深松绿毛呢、一道哑金细线、胡桃木扶手、地板与桌下投影。
- 两张底图均无扑克牌、花色、筹码、庄家钮、座位圈、杯架孔或椅子。八座圆点仅出现在总览下排。
- 三张图均无文字、数字、字母、签名、水印、商标、人物、手、动物、宗教符号、武器或霓虹光效。
