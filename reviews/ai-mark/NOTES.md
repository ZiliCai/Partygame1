# AI 玩家标记候选

[实际尺寸总览](overview.jpg)采用同一张站内头像 `a01.jpg`。按 100% 查看，可直接比较名字旁 16 px、头像右下 18 px 和两种难度胶囊中 14 px 的效果。

## 文件规格

同款的两个尺寸从同一原画等比缩放，保留透明通道。下表字节数取自交付文件。

| 文件 | 尺寸 | 字节数 |
| --- | ---: | ---: |
| [tinbot.webp](candidates/tinbot.webp) | 96 × 96 | 4,798 |
| [tinbot@2x.webp](candidates/tinbot@2x.webp) | 192 × 192 | 12,282 |
| [windup.webp](candidates/windup.webp) | 96 × 96 | 5,936 |
| [windup@2x.webp](candidates/windup@2x.webp) | 192 × 192 | 15,008 |
| [gearface.webp](candidates/gearface.webp) | 96 × 96 | 6,630 |
| [gearface@2x.webp](candidates/gearface@2x.webp) | 192 × 192 | 14,518 |
| [automaton.webp](candidates/automaton.webp) | 96 × 96 | 5,362 |
| [automaton@2x.webp](candidates/automaton@2x.webp) | 192 × 192 | 14,394 |
| [spark.webp](candidates/spark.webp) | 96 × 96 | 5,990 |
| [spark@2x.webp](candidates/spark@2x.webp) | 192 × 192 | 15,400 |

## 红线与小尺寸自查

逐张检查了独立标记。五款均无文字、数字、字母、品牌、宗教符号、武器或扑克花色。物件本身构成外轮廓，无圆章底盘、黑金会员签或 Lv 胶囊外框。三款有眼睛的物件仅用圆点或短椭圆表现眼睛，均无人脸、手或人体。总览中的文字、站内头像和难度胶囊仅用于示范摆放。

| 候选 | 造型核对 | 14 px 实际观察 |
| --- | --- | --- |
| 铁皮机器人头 | 方圆铁皮头，仅两点眼 | 橙红天线球和横宽铁皮头在两种底色上都可辨。双眼缩成两个暗点，侧铆钉主要贡献外轮廓。 |
| 发条钥匙 | 双耳钥匙，无五官 | 斜置双耳间的镂空透出胶囊底色，短杆仍可见。深棕底上耳环下沿偏暗，黄铜圈在此尺寸很细。 |
| 齿轮 | 八齿齿轮，仅孔内两点眼 | 外圈齿槽在两种底色上都可辨。中心橙点很小，眨眼的大小差要到大图才清楚。 |
| 木制自动人偶 | 圆头圆身木偶，仅两点眼 | 圆木头和青蓝身体的上下分色清楚。背后的钥匙缩成一个侧凸小点，14 px 下较难单凭它联想到发条。 |
| 灵光芯片 | 四边各两根引脚，中心为闪电 | 芯片主体和暖黄闪电在深浅底都清楚。短引脚在头像角标及 96 px 大图里比在胶囊里更容易数清。 |

## 生成提示词

使用内置 imagegen，开启透明背景。每张原画的完整提示词由下方共用段和对应的候选段依次连接。

### 共用段

A single isolated icon for a Chinese tabletop game's computer-player marker. Centered on a square genuinely transparent canvas, object occupies 88% on longest dimension. Traditional hand-painted opaque gouache board-game illustration: substantial flat color shapes, subtle broken dry-brush on paper within object only, economical deep petrol contour, pale cool upper-left edge light, soft painted shadows within object. Very clear silhouette readable at 14 pixels, with restrained blue-steel or cool teal paint and one warm accent. No scenery, floor shadow, circular backing, medallion, labels, writing, numbers, letters, logos, glow, glossy 3D, hard vector gradients, people, hands or human facial features.

### 铁皮机器人头

A front-on friendly tin robot HEAD ONLY: squat rounded square painted steel-blue tin head, one large rivet protruding from either side like a tiny ear, two well-spaced solid dark dot eyes on pale steel-blue face. A single short antenna on top with a substantial vermilion-orange ball. No mouth, brow, legs or neck. Broad uncluttered forehead, simple tin casing.

### 发条钥匙

A single old toy wind-up key, entire object tipped diagonally about 25 degrees, its broad two-eared butterfly bow at top and short stout square shaft at bottom. Two large open finger holes punched through the rounded ears, with genuine empty negative space. Painted teal-blue metal with just one narrow brass collar encircling the stem. Iconic simple outline; no teeth like a door key, no strings, no additional toy.

### 齿轮

A single chunky eight-tooth steel-blue spur gear, viewed almost straight on, rotated a little. Exactly eight broad rectangular teeth, with deep open gaps. Its center bore is a dark inset well. Inside, two tiny warm orange dot eyes (one slightly smaller, like a wink) give it character. Simple uncluttered center. No mouth, spokes, screws, rim ornaments or extra gears.

### 木制自动人偶

A compact lathe-turned wooden wind-up toy automaton. Front three-quarter view: one round natural beechwood ball head with just two dark dot eyes, perched on one stout round teal-painted wooden body. A prominent blue-teal triangular neckerchief tied at the neck, knot at one side; a little but clearly visible butterfly winding key projects from behind the right shoulder. No hair, nose, mouth, arms, hands, legs or separate stand. Warm unpainted timber confined to ball head and a slim worn wood edge at foot. A mechanical toy silhouette.

### 灵光芯片

An almost front-on matte teal-blue microchip with gently rounded square corners, exactly TWO sturdy short pins projecting from EACH of its four edges, eight pins altogether. A single broad warm ochre-yellow lightning bolt painted prominently in the middle. Simple slab and blocky pins, unlettered. No other interior symbols, no eyes, no wires or circuit traces.
