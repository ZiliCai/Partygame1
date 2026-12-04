# 对局投掷素材交付

## 文件与体积

资源目录为 `apps/web/public/assets/throw/`。两档从同一张透明原画分别缩放。下表采用十进制 KB（1 KB = 1,000 字节），逐文件计算上限。

| 1x 文件 | 尺寸（px） | 字节数 | @2x 文件 | 尺寸（px） | 字节数 | 单文件上限 |
| --- | --- | ---: | --- | --- | ---: | ---: |
| `splat-tomato.webp` | 128×128 | 9,362 | `splat-tomato@2x.webp` | 256×256 | 10,906 | 14 KB |
| `splat-egg.webp` | 128×128 | 10,102 | `splat-egg@2x.webp` | 256×256 | 13,122 | 14 KB |
| `burst-tomato.webp` | 160×160 | 15,976 | `burst-tomato@2x.webp` | 320×320 | 15,616 | 16 KB |
| `burst-petals.webp` | 160×160 | 8,442 | `burst-petals@2x.webp` | 320×320 | 14,730 | 16 KB |
| `drip-tomato.webp` | 32×64 | 926 | `drip-tomato@2x.webp` | 64×128 | 1,882 | 4 KB |
| `egg.webp` | 96×96 | 2,332 | `egg@2x.webp` | 192×192 | 5,108 | 6 KB |
| `slipper.webp` | 96×96 | 2,656 | `slipper@2x.webp` | 192×192 | 5,474 | 6 KB |
| `flower.webp` | 96×96 | 3,640 | `flower@2x.webp` | 192×192 | 5,958 | 6 KB |
| `coin.webp` | 64×64 | 2,126 | `coin@2x.webp` | 128×128 | 4,290 | 5 KB |
| `coin-pile.webp` | 128×96 | 4,680 | `coin-pile@2x.webp` | 256×192 | 9,922 | 10 KB |

番茄飞行图标沿用 `apps/web/public/assets/growth/items/tomato.webp`。

## 绘制提示词

使用内置 ImageGen，每张原画单独生成，均启用透明背景。每次输入由以下共用段和对应的逐图段组成。

### 共用段

Traditional warm hand-painted gouache inventory art for a cozy tabletop game. Broad chunky layered opaque pigment shapes, subtle dry-brushed texture right inside the silhouette, sparing sepia contour accents. Light from upper left. Crisp, playful comic freeze-frame. Isolate on genuine transparent alpha, with breathing room around every edge. No ground plane, drop shadow, background disc, frame or sticker border. No text, letters, numerals, seals, logos, people, faces, hands, feet, religious motifs, weapons, playing-card suits or famous board-game graphics. No photorealism, 3D render, neon or glows.

### 逐图段

**`splat-tomato.webp`**

Frontal flat impact decal for a small round avatar. Only a smashed edible tomato. A thick asymmetrical central mass of tangerine-orange pulpy flesh, two scarlet folded rind shards, several pale yellow seeds, one tiny green calyx fragment, and peripheral juice flecks. Two or three distinct sticky downward orange runs of unequal lengths with bead tips. Sunny orange-red food, never blood. No intact fruit, plate or avatar.

**`splat-egg.webp`**

Frontal impact decal of a raw egg thrown against a vertical surface. Thick soft golden-orange yolk centered inside a spreading irregular splash of TRANSLUCENT pale yellow raw albumen, actual partial alpha inside the white so avatar color shows through. Three distinct jagged ivory eggshell fragments, a few flying droplets. Two or three hanging viscous streams of unequal length along lower edge. Slim cream glints trace the perimeter. No frying, cooked opaque egg white, pan, surface or avatar.

**`burst-tomato.webp`**

A single explosive impact frame: an OPEN annulus of disconnected bright tangerine tomato pulp, red-orange torn peel, juice droplets and pale lemon seeds, radiating OUTWARD from an entirely empty transparent center. At least the middle 40 percent of the width is vacant. Irregular alternating large pieces and small streaking droplets, asymmetric playful energy, no complete fruit, no contiguous puddle or circle outline. Compact square silhouette.

**`burst-petals.webp`**

A ring of detached flower petals in midair bursting OUTWARD. Coral pink, carmine and sunflower yellow broad petals curl and tumble, loosely arranged around an empty transparent center at least 40 percent of the canvas width. Foreshortened single folded petals with sparing brush accents and an irregular outline. Strong radial motion, no complete flower heads, stalks, confetti, disk or central blossom.

**`drip-tomato.webp`**

One single narrow vertical rivulet of fresh orange-red tomato juice sliding down glass, isolated without showing the glass. Short broad irregular shoulder at top, tapering neck below and ONE plump pendant droplet at the very bottom, all connected. Height around three times width. Small tangerine highlight in the drop, hand-painted simple silhouette, no loose splashes or puddle.

**`egg.webp`**

One WHOLE uncracked white raw chicken egg tipped playfully 22 degrees off vertical, broader rounded base lower left and narrower end upper right. Pearl-white shell, soft muted warm taupe shadow along lower right, a creamy chalk brushstroke upper left. Bold simple egg outline readable on cream UI. No speckles, broken shell, extra eggs, smear or motion lines.

**`slipper.webp`**

One blue and white plastic flip-flop sailing diagonally upper right. Dynamic three-quarter angle shows chunky layered white and marine blue sole edge toward the viewer plus a clearly readable cobalt Y-shaped thong on a light footbed. Boldly foreshortened with broad toe and narrow heel. Plain unbranded, no foot, pair, loose marks or speed lines.

**`flower.webp`**

One compact bouquet angled diagonally, EXACTLY THREE clearly distinct blossoms, two coral-rose pink flowers and one honey-yellow flower, a couple of sage leaves. Tapered ochre kraft paper tightly wraps the short stems at the lower end. Simple large flower heads with bold asymmetrical petals, a jaunty airborne silhouette readable as a small inventory icon. No other blossoms or loose petals.

**`coin.webp`**

One large nearly perfectly front-facing round gold coin. Thick amber lower-right edge, one broad raised golden rim, pale buttery highlight from upper left, honey-yellow face. EMBOSSED FACE MARK IS EXACTLY THREE LARGE SEPARATE round ochre dimples, arranged in a single diagonal line like the three pips on a die, with generous clear space around them. Depict only three pips on the coin, no die outline, no cube, no square, no hole, no additional ornament. Economical shapes drawn to read at 16px.

**`coin-pile.webp`**

A small compact pile of exactly FIVE matching round honey-gold coins. Four low overlapping coins loosely stacked at a shallow angle, one tipped almost face-on against the stack to clearly display EXACTLY THREE round ochre dimples arranged in one diagonal line like dice pips. All visible coin faces share this design. Single raised gold rim, thick amber edges with buttery brush highlights. Low wide composition, about 4:3. No die outline, cube, square, hole, decorative marks, sparkles or treasure chest.

## 效果与红线核查

- 总览取自交付的 WebP。灰色圆直径为 56 px，贴图显示宽度为 80 px，两者比例为 70%。每组左侧为同一构图的两倍细节。
- 番茄贴图用橙红果肉、番茄皮、绿蒂和浅黄籽表现受击，末端留有下挂汁滴。生鸡蛋保留金黄蛋黄、半透明蛋清和浅色碎壳。
- 两种爆开贴图已检查两档中心区域的透明通道，保留透空位置。拖鞋、鸡蛋和花束图标的主体最长边约占画布的 88%。
- 金币正面为沿对角线排列的三点，币边有厚度。总览另附 16 px 与 20 px 实际缩图。
- 逐图检查了文字、数字、字母、印章字、人物、脸、手、宗教符号、武器、品牌商标、扑克花色和现成桌游标志，素材中均未出现。金币没有方孔。
