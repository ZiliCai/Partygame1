# 干瞪眼 · 横桌与竖桌

两张底图均为正俯视。左上方暖光照亮焦糖樱桃木扶手的倒角，深孔雀靛青羊毛呢沿内缘收暗，贴边留一道哑金细线。

## 成品与留白

| 文件 | 像素 | 字节数 | 左留白 | 右留白 | 上留白 | 下留白 |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| table-desktop.webp | 1600 × 960 | 182,770 | 约 176 px · 11.0% | 约 176 px · 11.0% | 约 125 px · 13.0% | 约 125 px · 13.0% |
| table-mobile.webp | 900 × 1200 | 136,470 | 约 126 px · 14.0% | 约 126 px · 14.0% | 约 120 px · 10.0% | 约 120 px · 10.0% |
| overview.jpg | 1401 × 1032 | 297,439 | — | — | — | — |

留白取自最终 WebP 解码图。沿水平、垂直中轴，从画布边缘量到木扶手外缘，投影计入外围留白。左右按画布宽度计算，上下按高度计算。手绘暗边与投影交接处约有 1–2 px 的判读误差。

## 六人围坐检视

总览使用 `#F7F3EC` 底色。上排并列展示两张完整底图，下排用六个米白点标记各自木扶手上的名片中心示意位置。下表坐标对应原尺寸底图，以左上角为原点，从桌顶顺时针排列。

| 画幅 | 顶 | 右上 | 右下 | 底 | 左下 | 左上 |
| --- | --- | --- | --- | --- | --- | --- |
| 横桌 | (800, 152) | (1333, 288) | (1286, 730) | (800, 808) | (314, 730) | (267, 288) |
| 竖桌 | (450, 145) | (740, 384) | (739, 816) | (450, 1055) | (161, 816) | (160, 384) |

## 生成提示词

使用内置 ImageGen 分别生成两张原画。每次使用共同提示词，再接对应画幅提示词。导出时按木扶手外缘校准留白，并统一青呢中心色调。

**共同提示词**

> Use case: stylized-concept. Individual finished opaque hand-painted board-game background for 干瞪眼. One empty perfectly centered racetrack / stadium cherrywood table on a dark warm brown wide-plank floor, exact orthographic vertical overhead view. Shape bilaterally symmetric about BOTH axes, semicircular ends and two straight runs. Museum-quality traditional opaque gouache/oil, fine directional dry brush following cherrywood grain around the rim, visually quiet matte wool with very subtle nap, flat floor in broad restrained brushstrokes, no photo or 3D render. Soft upper-left warm illumination skims a rounded caramel-red cherrywood bevel; understated soft cast shadow. Wide open blue peacock indigo felt #1E4658 at center and #112B38 at perimeter, one single hairline muted antique gold inlay immediately inside the rim. Every surface entirely bare. No text, digits, letters, symbols, artwork on the tabletop, cards, suits, chips, dealer button, seats, seat circles, chairs, cups, people, hands, animals, objects, pockets, emblems, branding, watermarks or neon. Full bleed, no framing border.

**横桌**

> Horizontal 5:3 canvas, 1600 by 960. Long axis left to right; straight upper and lower rails, semicircular ends left and right. Outer rim occupies x=11%..89%, y=13%..87%, keep surrounding floor visible on all four sides. Rail approximately 52 pixels wide at final size.

**竖桌**

> Portrait 3:4 canvas, 900 by 1200. Long axis vertical; left and right rails long and straight, semicircular ends at TOP and BOTTOM. Outer rim occupies x=14%..86%, y=10%..90%, keep substantial quiet floor margins on all four sides. Rail approximately 48 pixels wide at final size.

## 红线自查

- 已目检两张底图的桌内、扶手与地板。画面仅含木地板、桌影、木扶手、青呢与单圈金线。
- 两张底图均无扑克牌、花色、筹码、庄家钮、座位圆圈、椅子、茶杯或其他杂物。六人检视点仅出现在总览下排。
- 三张图片均无文字、数字、字母、水印、品牌标志、宗教图案、武器、人物、手、动物或霓虹效果。
