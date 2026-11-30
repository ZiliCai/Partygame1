# 《地产强手》地区徽记交付记录

两张地图各有 8 枚徽记。每张 WebP 为 96 × 96 像素，圆章直径 88 像素，占画布的 91.7%，四边各留 4 像素透明边。总览从最终 WebP 排版，每组从左到右按 96、36、16 像素显示。

## 文件大小

文件位于 `apps/web/public/assets/monopoly/` 下对应的地图目录中。字节数取自最终文件。

| 文件名 | 南京片区 | 字节 | 希腊片区 | 字节 |
| --- | --- | ---: | --- | ---: |
| `region-brown.webp` | 江北 | 5,210 | 伊庇鲁斯 | 5,078 |
| `region-sky.webp` | 下关 | 4,960 | 伯罗奔尼撒西 | 5,408 |
| `region-magenta.webp` | 河西 | 4,338 | 阿尔戈利斯 | 5,174 |
| `region-orange.webp` | 城南 | 4,950 | 北方 | 5,334 |
| `region-red.webp` | 秦淮 | 4,494 | 克里特与罗德岛 | 5,310 |
| `region-yellow.webp` | 鼓楼 | 5,204 | 伊奥尼亚群岛 | 5,656 |
| `region-green.webp` | 新街口 | 4,614 | 基克拉泽斯 | 4,804 |
| `region-blue.webp` | 钟山 | 5,400 | 名胜 | 4,932 |

## 生成提示词

使用内置 ImageGen 逐枚生成透明底原图。每条完整提示词由下列公共段与对应的主体段顺序拼接，公共段中的 `REGION_COLOR` 均替换为表内色值。

> Use case: stylized-concept. A single square transparent PNG game asset: one front-facing perfectly round Nanjing/Greece property board-game district badge. Thin single flat circular rim in REGION_COLOR, opaque pale warm cream #FBF3E2 disk, everything outside disk truly transparent. Entire disk centered, diameter 92% of square with equal clear padding. Flat medallion face, no bevel, no shadow. Within it, one bold tiny pictorial vignette in traditional hand-painted opaque gouache matching warm Chinese architectural game miniatures, subtle dry brush and paper tooth, light from upper left, simplified chunky interlocking color shapes, spare dark contour accents. Motif occupies 76% of disk diameter and must have a strong silhouette at 16 pixels. Main painted shapes predominantly REGION_COLOR, allow warm paper highlights and one secondary natural accent. No scenic clutter, ornamental border, text, letters, numbers, seal marks, brand, human, animal, deity, religious symbol, temple, church, cross or weapon. Subject:

| 地图 | 片区 | REGION_COLOR | 主体段 |
| --- | --- | --- | --- |
| 南京 | 江北 | `#78350F` | One low ochre wooded hill topped with just three distinct sculptural pine trees in brown umber, a few muted olive needles. |
| 南京 | 下关 | `#0284C7` | One small side-view Yangtze sailboat, high sweeping blue triangular sail, warm light hull, two short broad blue river ripples. |
| 南京 | 河西 | `#BE185D` | One modern low magenta arch bridge in side elevation over two strokes of river water. A single sweeping rose arch above a slim straight deck, with only two chunky vertical supports. |
| 南京 | 城南 | `#EA580C` | Nanjing Zhonghua Gate as an orange Chinese fortified city gate viewed from the front: a broad crenellated orange wall with exactly THREE large clear rounded arch doorways, small middle raised battlement. No temple roof. |
| 南京 | 秦淮 | `#DC2626` | One suspended round Chinese red river lantern with a short curved hanging cord, a little tassel, and two horizontal ripple strokes directly beneath. The lantern is large, vivid vermilion, no writing. |
| 南京 | 鼓楼 | `#CA8A04` | One large golden Chinese barrel drum, three-quarter view, big cream oval upper drumhead, yellow ochre barrel with a few chunky studs, no sticks. |
| 南京 | 新街口 | `#15803D` | Exactly three modern blocky Nanjing downtown towers of clearly different heights, tallest in middle, rich jade emerald green facade planes with just a few chunky warm lit windows. |
| 南京 | 钟山 | `#1D4ED8` | Bold silhouette of Mount Zhongshan, two joined indigo mountain ridges, in front of them one sweeping plum twig bearing two large simple warm pink five-petaled plum blossoms. Sparse, legible. |
| 希腊 | 伊庇鲁斯 | `#78350F` | A rustic Epirus humpback stone footbridge, one big arch opening cut out under a solid hump of ochre brown masonry, between two small rocky valley slopes. Few large stones. |
| 希腊 | 伯罗奔尼撒西 | `#0284C7` | A wreath of two curved olive branches, almost a complete circle with an open top and a big cream central opening. Six broad distinct blue olive leaves on each side, branches rich river blue. No ribbon. |
| 希腊 | 阿尔戈利斯 | `#BE185D` | A steep ancient Greek open-air theatre seen high from the front: a HALF-DISC fan of three bold concentric raspberry-magenta stepped seating tiers opening toward a small semicircular orchestra. Two radial aisles. No other structures. |
| 希腊 | 北方 | `#EA580C` | Three tall blunt, irregular natural Meteora sandstone rock spires at different heights, one slightly tilted, terracotta orange, bold rock faces and flat fractured tops. Bare rock only, absolutely no buildings. |
| 希腊 | 克里特与罗德岛 | `#DC2626` | One vivid red ancient Greek amphora with two chunky loop handles, round belly and short foot. Only simple cream geometric bands with a single row of large diamonds. No figurative imagery. |
| 希腊 | 伊奥尼亚群岛 | `#CA8A04` | One turquoise cove encircled on three sides by a chunky horseshoe of WHITE limestone cliffs, warm sunlit golden ochre top planes and ochre shadow edges, tiny ochre sand crescent. High three-quarter aerial view. No boat. |
| 希腊 | 基克拉泽斯 | `#15803D` | One white Cycladic windmill with a simple tapering whitewashed round tower, green shaded side and dark emerald conical roof, four broad triangular green sailcloth vanes radiating from its hub. One small door. No religious marks. |
| 希腊 | 名胜 | `#1D4ED8` | One isolated indigo fluted classical Ionic stone column with a broad scroll capital and base, in front of a small warm golden-orange setting sun disk offset to one side. No building or temple. |

## 红线自查

- 逐枚检查 96 像素图和缩略图，徽面均无文字、字母、数字、印章字或品牌标识。总览的片区名位于徽记下方。
- 16 枚均无人像、动物、神像、宗教符号或武器。希腊北方仅绘岩柱，名胜为独立石柱与落日，克里特与罗德岛的陶罐仅用几何纹样。
- 透明通道与文件大小已从最终编码的 WebP 复核。
