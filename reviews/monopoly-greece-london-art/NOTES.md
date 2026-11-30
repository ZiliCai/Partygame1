# 《地产强手》希腊与伦敦地图美术

[希腊总览](overview-greece.jpg) · [伦敦总览](overview-london.jpg)

两张总览的左图是交付底图，中图按地图数据叠加全部 48 个格心与连线，格号从 0 起算。地标和公共格按 192 px、40 px 并排展示。伦敦徽记另列 96 px、36 px、16 px 三种尺寸。

## 构图与格位

- 希腊采用 11 × 11 格。比雷埃夫斯港下方留出海面，接入基克拉泽斯岛链，横向的克里特岛承接南侧岛屿路线。西侧海上保留伊奥尼亚小岛。第 14、15、16 格的实际坐标依次为 (9,10)、(8,10)、(7,10)，另在右下方海域绘入三座浅色岩岛供这段路线落位。
- 伦敦采用 10 × 10 格。泰晤士河横穿中部，西桥承接第 2 列的 24、25 格，东桥承接第 7 列的 47、46 格，两处桥面均贯通南北岸。东南侧保留格林尼治绿地。

## 题字逐笔核对

将两张 360 × 600 成品与南京题字原寸并排检查。深褐墨色，纵向各排两字，四周透明，落笔和收笔均完整。

| 字 | 核对部位 | 结论 |
| --- | --- | --- |
| 希 | 上方撇与点相交，下面的横、撇和「巾」的竖、横折钩、中竖齐全 | 7 画，正确 |
| 腊 | 左侧「月」有两道内横，右侧「昔」上部两竖两横，下方「日」有内横、底横 | 12 画，简体正确 |
| 伦 | 单人旁撇、竖分明，右侧「仑」上半撇捺张开，下半撇与竖弯钩齐全 | 6 画，简体正确 |
| 敦 | 左侧「享」从上至下可辨点横、口、子，右侧反文的撇、横、撇、捺齐全 | 12 画，正确 |

## 成品检查

- 按两份地图数组逐格核对文件名。地产、交通站、公共事业及游览格各有专属图，重复出现的公共格共用对应的类型图。
- 逐张解码 WebP，核对像素尺寸、实际字节数和透明通道。题字、地标、公共格图标及徽记的最外侧像素均透明。容量按十进制 KB 校验。

## 红线自查

- 以最终导出的图面检查题字以外的文字、字母、数字、招牌与车船标识，同时检查人物、动物、旗帜、宗教符号和品牌标志。总览中的名称、格号与尺寸仅用于审图。
- 希腊重点检查迈锡尼门楣、卡兰巴卡石柱顶部和蓝顶房屋。伦敦重点检查圣保罗圆顶、唐人街牌楼、巡警亭、铁路大厅和公交车道。

逐张审看最终 WebP 和小尺寸对照图，未见简报所列禁用内容。迈锡尼门楣保留空三角，迈泰奥拉石柱与圣保罗圆顶顶部干净。四座伦敦车站分别使用双塔立面、三跨拱棚、石拱入口和折板雨棚。希腊月笺及两地税单均采用独立物件构图，伦敦公交车道用红色路面和路锥辨识。

### 游戏内读取条件

当前客户端根据地图数据中的 `art.painted` 决定是否加载整套美术，伦敦徽记另由 `art.emblems` 控制。交付时源文件中，希腊只启用了徽记，伦敦尚未设置这两个标记。两张总览直接使用本次交付的 WebP。

## 希腊文件清单

目录 `apps/web/public/assets/monopoly/greece/`。本次新增 43 张 WebP，合计 1,008,558 字节。

| 文件 | 对应内容 | 像素 | 字节 |
| --- | --- | ---: | ---: |
| `title-greece.webp` | 竖排书法题字 | 360 × 600 | 44,856 |
| `map-base.webp` | 无字地图底图 | 1600 × 1600 | 282,246 |
| `tile-1.webp` | 雅典卫城（2, 5） | 192 × 192 | 14,886 |
| `tile-2.webp` | 普拉卡老城（3, 5） | 192 × 192 | 17,194 |
| `tile-3.webp` | 比雷埃夫斯港（4, 5） | 192 × 192 | 17,840 |
| `tile-5.webp` | 科林斯（6, 4） | 192 × 192 | 17,580 |
| `tile-6.webp` | 迈锡尼街区（7, 4） | 192 × 192 | 17,030 |
| `tile-7.webp` | 纳夫普利奥（8, 4） | 192 × 192 | 15,610 |
| `tile-8.webp` | 橄榄油庄园（9, 4） | 192 × 192 | 17,316 |
| `tile-9.webp` | 斯巴达（10, 5） | 192 × 192 | 17,300 |
| `tile-11.webp` | 奥林匹亚街区（10, 7） | 192 × 192 | 17,722 |
| `tile-12.webp` | 帕特雷（10, 8） | 192 × 192 | 17,022 |
| `tile-14.webp` | 扎金索斯（9, 10） | 192 × 192 | 17,536 |
| `tile-15.webp` | 凯法洛尼亚（8, 10） | 192 × 192 | 17,138 |
| `tile-16.webp` | 科孚（7, 10） | 192 × 192 | 16,350 |
| `tile-21.webp` | 帕尔加（2, 10） | 192 × 192 | 17,120 |
| `tile-23.webp` | 埃伊纳岛（0, 9） | 192 × 192 | 17,826 |
| `tile-24.webp` | 雅典机场（0, 8） | 192 × 192 | 15,828 |
| `tile-25.webp` | 拉夫里翁港（0, 7） | 192 × 192 | 17,566 |
| `tile-27.webp` | 苏尼翁海角（0, 5） | 192 × 192 | 17,112 |
| `tile-29.webp` | 格利法扎（1, 4） | 192 × 192 | 17,652 |
| `tile-30.webp` | 米科诺斯（4, 6） | 192 × 192 | 17,108 |
| `tile-31.webp` | 纳克索斯（5, 6） | 192 × 192 | 17,364 |
| `tile-32.webp` | 帕罗斯（6, 6） | 192 × 192 | 16,296 |
| `tile-33.webp` | 圣托里尼（7, 6） | 192 × 192 | 16,680 |
| `tile-34.webp` | 爱琴海风电场（8, 7） | 192 × 192 | 17,900 |
| `tile-36.webp` | 伊拉克利翁（6, 8） | 192 × 192 | 17,514 |
| `tile-37.webp` | 干尼亚（5, 8） | 192 × 192 | 13,366 |
| `tile-38.webp` | 罗德岛（4, 8） | 192 × 192 | 17,864 |
| `tile-39.webp` | 伊拉克利翁港（3, 8） | 192 × 192 | 15,636 |
| `tile-40.webp` | 德尔斐街区（5, 3） | 192 × 192 | 17,110 |
| `tile-41.webp` | 卡兰巴卡（5, 2） | 192 × 192 | 17,228 |
| `tile-43.webp` | 约阿尼纳（6, 0） | 192 × 192 | 16,740 |
| `tile-44.webp` | 塞萨洛尼基（7, 0） | 192 × 192 | 16,708 |
| `tile-45.webp` | 塞萨洛尼基港（8, 0） | 192 × 192 | 17,228 |
| `tile-46.webp` | 卡瓦拉（9, 1） | 192 × 192 | 17,076 |
| `kind-go.webp` | 雅典与伊拉克利翁银行 · 0, 35 | 192 × 192 | 16,414 |
| `kind-jail.webp` | 港务检查站 · 10 | 192 × 192 | 17,618 |
| `kind-gotojail.webp` | 误了渡轮 · 20 | 192 × 192 | 14,648 |
| `kind-free.webp` | 海滩假日 · 17 | 192 × 192 | 17,078 |
| `kind-chance.webp` | 机会信封 · 4, 18, 22, 47 | 192 × 192 | 14,262 |
| `kind-fate.webp` | 命运月笺 · 26, 28, 42 | 192 × 192 | 14,710 |
| `kind-tax.webp` | 税款单据 · 13, 19 | 192 × 192 | 11,280 |

审图文件 `reviews/monopoly-greece-london-art/overview-greece.jpg`，1480 × 3058，1,166,620 字节。

## 伦敦文件清单

目录 `apps/web/public/assets/monopoly/london/`。本次新增 50 张 WebP，合计 1,048,328 字节。

| 文件 | 对应内容 | 像素 | 字节 |
| --- | --- | ---: | ---: |
| `title-london.webp` | 竖排书法题字 | 360 × 600 | 54,028 |
| `map-base.webp` | 无字地图底图 | 1600 × 1600 | 289,192 |
| `tile-1.webp` | 白金汉宫（3, 3） | 192 × 192 | 15,340 |
| `tile-2.webp` | 斯隆广场（2, 3） | 192 × 192 | 17,740 |
| `tile-3.webp` | 维多利亚站（1, 3） | 192 × 192 | 17,612 |
| `tile-4.webp` | 切尔西（0, 3） | 192 × 192 | 17,620 |
| `tile-5.webp` | 南肯辛顿（0, 2） | 192 × 192 | 17,282 |
| `tile-6.webp` | 荷兰公园（0, 1） | 192 × 192 | 17,872 |
| `tile-7.webp` | 诺丁山（0, 0） | 192 × 192 | 16,976 |
| `tile-8.webp` | 帕丁顿站（1, 0） | 192 × 192 | 14,442 |
| `tile-10.webp` | 苏豪区（3, 0） | 192 × 192 | 16,736 |
| `tile-11.webp` | 唐人街（4, 0） | 192 × 192 | 17,312 |
| `tile-12.webp` | 考文特花园（5, 0） | 192 × 192 | 16,448 |
| `tile-15.webp` | 哈克尼（8, 0） | 192 × 192 | 17,974 |
| `tile-16.webp` | 布里克巷（9, 0） | 192 × 192 | 15,234 |
| `tile-17.webp` | 肖迪奇（9, 1） | 192 × 192 | 16,584 |
| `tile-19.webp` | 伦敦塔（9, 3） | 192 × 192 | 16,698 |
| `tile-20.webp` | 利德贺市场（8, 3） | 192 × 192 | 17,400 |
| `tile-21.webp` | 齐普赛街（7, 3） | 192 × 192 | 14,822 |
| `tile-22.webp` | 圣保罗大教堂（6, 3） | 192 × 192 | 16,674 |
| `tile-23.webp` | 巴比肯（5, 3） | 192 × 192 | 17,900 |
| `tile-25.webp` | 滑铁卢站（2, 5） | 192 × 192 | 16,570 |
| `tile-26.webp` | 伦敦眼（2, 6） | 192 × 192 | 17,926 |
| `tile-27.webp` | 南华克（3, 6） | 192 × 192 | 16,742 |
| `tile-28.webp` | 博罗市场（4, 6） | 192 × 192 | 17,866 |
| `tile-29.webp` | 泰晤士游船（5, 6） | 192 × 192 | 12,256 |
| `tile-31.webp` | 伦敦桥站（7, 6） | 192 × 192 | 14,280 |
| `tile-32.webp` | 卡蒂萨克号（8, 6） | 192 × 192 | 17,098 |
| `tile-33.webp` | 格林尼治公园（8, 7） | 192 × 192 | 17,766 |
| `tile-34.webp` | 皇家天文台（8, 8） | 192 × 192 | 16,896 |
| `tile-35.webp` | 泰晤士河缆车（8, 9） | 192 × 192 | 17,326 |
| `tile-39.webp` | 布里克斯顿（4, 9） | 192 × 192 | 17,004 |
| `tile-41.webp` | 克拉珀姆（2, 9） | 192 × 192 | 16,904 |
| `tile-42.webp` | 巴特西（1, 9） | 192 × 192 | 16,798 |
| `tile-46.webp` | 塔桥（7, 5） | 192 × 192 | 15,470 |
| `kind-go.webp` | 威斯敏斯特与杜尔维奇银行 · 0, 38 | 192 × 192 | 16,916 |
| `kind-jail.webp` | 巡警亭 · 18 | 192 × 192 | 16,832 |
| `kind-gotojail.webp` | 误闯公交车道 · 36 | 192 × 192 | 9,788 |
| `kind-free.webp` | 摄政公园 · 13 | 192 × 192 | 17,194 |
| `kind-chance.webp` | 机会信封 · 9, 24, 37, 45 | 192 × 192 | 15,568 |
| `kind-fate.webp` | 命运月笺 · 14, 30, 43, 47 | 192 × 192 | 15,742 |
| `kind-tax.webp` | 税款单据 · 40, 44 | 192 × 192 | 15,212 |
| `region-brown.webp` | 东区 | 96 × 96 | 5,538 |
| `region-sky.webp` | 格林尼治 | 96 × 96 | 6,784 |
| `region-magenta.webp` | 南岸 | 96 × 96 | 6,814 |
| `region-orange.webp` | 南伦敦 | 96 × 96 | 5,156 |
| `region-red.webp` | 西区 | 96 × 96 | 6,274 |
| `region-yellow.webp` | 肯辛顿 | 96 × 96 | 6,048 |
| `region-green.webp` | 金融城 | 96 × 96 | 5,604 |
| `region-blue.webp` | 骑士桥 | 96 × 96 | 6,070 |

审图文件 `reviews/monopoly-greece-london-art/overview-london.jpg`，1480 × 3318，1,159,033 字节。

## 生成提示词

以下为内置 ImageGen 使用的提示词。每张题字、底图、地标、公共格及徽记分别出图。

### 题字与底图

**希腊题字**

Chinese brush calligraphy, vertical inscription of exactly two simplified Chinese characters 「希腊」. Upper character 「希」, lower character 「腊」. In a vertical 3:5 composition, generous margins. Firm thick dark umber ink on genuinely transparent background, expressive traditional semi-regular running brush script with slightly dry bristle tips, natural pressure changes, strong balanced character bodies, same style as an antique travel album brush title. Clearly legible standard strokes and components, NO seal, frame, other marks or signature.

**希腊底图**

Square full-bleed illustrated terrain underlay, historical travel atlas of Greece in warm sunlight, very high nearly overhead slightly oblique view, gouache on warm paper, fine pencil and gently stippled olive trees, softly muted pale ochre, sage and cerulean. Big luminous open Aegean in center and right. Schematic north-up coast hugs top and left edges. Mountainous mainland NW with a tiny cluster of sheer bare Meteora pillars in upper middle. Peloponnese is a peninsula on lower left, broken coastline, west-side Ionian islets. At x=.41 y=.50 Piraeus promontory is a coastal tip, immediately open water south to Mykonos x=.41 y=.59. A chain of four distinct little Cycladic islets across x=.41-.69 y=.59, surrounded by turquoise sea. Elongated narrow Crete stretches east-west in southern water around y=.76 and x=.28-.66, separated by water from mainland. Three additional pale cliff islets in open water near bottom right at x=.68,.77,.86 y=.95 to support abstract game coordinates. Small whitewashed hamlets with blue roofs, olive groves, stone lanes integrated subtly. Relaxed pale sea hatching, no routes or game elements, no frame or margins. No letters, numbers, text, flags, animals, people, religion, statues, monasteries, crosses or brands.

**伦敦题字**

Chinese brush calligraphy, vertical inscription of exactly two simplified Chinese characters 「伦敦」. Upper character 「伦」, lower character 「敦」. In a vertical 3:5 composition, generous margins. Firm thick dark umber ink on genuinely transparent background, expressive traditional semi-regular running brush script with slightly dry bristle tips, natural pressure changes, strong balanced character bodies, same style as an antique travel album brush title. Clearly legible standard strokes and components, NO seal, frame, other marks or signature.

**伦敦底图**

Square full bleed illustrated terrain underlay for a finely painted gouache travel board game, entire city viewed from high above at a slight oblique angle, north straight up. London in softly misted morning light, grey-green trees, desaturated brick terraces and cream limestone paths, watercolor paper grain, minute pencil hatching. An unbroken muted blue Thames crosses left to right through the middle fifth of image, river centered at y=.50, gentle bends but stays between y=.40 and .60. Exactly TWO north-south bridges, centered at x=.25 (low Westminster stone arches) and x=.75 (two understated Tower Bridge turrets). No other bridge. Upper two fifths leafy Georgian terrace blocks, parks and West End streets. Lower two fifths South Bank embankment promenade and modest market sheds, bottom right Greenwich rolling lawn. Evenly lit and low contrast, restrained tiny architectural detail suitable below board tokens. No border, margins, labels, letters, numbers, road markings, chess grid, game path, statues, animals, people, coats of arms, flags, brands, crosses or text.

### 地标与公共格

将通用画法、表中单图主体、当地配色和末尾限制按此顺序拼接，即为该张的完整提示词。

**通用画法**

A single isolated miniature for a hand-painted travel board game. Slight elevated isometric three-quarter view, entire outlined form fully visible in a square, compact readable silhouette at 40px. Delicate warm pencil contours with soft gouache, dry brush grain and gently shaded stone, cream highlights, tiny irregular ground patch and soft contact shadow. Match an antique illustrated travel guide miniature, detailed but not noisy or toy plastic. True transparent background, no backdrop or square tile base.

**末尾限制**

Absolutely no people, animals, faces, statues, weapons, crosses, religious symbols, flags, signage, posters, logos, letters, clock digits, numerals or words anywhere.

**希腊配色与主体**

Sunlit Mediterranean limestone, chalk white, cobalt, olive green and terracotta.

| 文件 | 单图主体 |
| --- | --- |
| `tile-1.webp` | Athens Acropolis: a distinct Parthenon ruin with long ochre colonnade, broken pediment on a two-step rocky plinth. |
| `tile-2.webp` | Plaka: stepped cobbled lane ascending between two ochre and rose plaster houses, terracotta roofs, purple bougainvillea arch. |
| `tile-3.webp` | Piraeus: large blue-hulled white passenger ferry moored bow out at a short stone jetty with thick bollard. |
| `tile-5.webp` | Corinth: a narrow deep turquoise canal cut through two steep honey-limestone walls, spanned by a single high iron truss bridge. |
| `tile-6.webp` | Mycenae: powerful Cyclopean stone gate of enormous irregular blocks, triangular empty relieving aperture above heavy rectangular lintel, no sculpture or animals. |
| `tile-7.webp` | Nafplio: compact Bourtzi sea castle on an irregular tiny rocky islet, single tall squared ochre keep and terracotta roof. |
| `tile-8.webp` | Olive oil estate: large old circular stone oil mill wheel, clay storage jar and a single silvery olive tree. |
| `tile-9.webp` | Sparta: two gnarly broad silver-green olive trees dominating in front of a small peaked blue-grey Taygetus ridge, tawny earth. |
| `tile-11.webp` | Olympia: one monumental weathered round stone arch leading to ancient stadium, sandy running earth behind it, an earth embankment. |
| `tile-12.webp` | Patras: deep terracotta municipal theatre with two tiers of cream arcades, central pediment and compact triangular roof. |
| `tile-14.webp` | Zakynthos: Navagio cove, iconic white limestone crescent cliff enclosing bright blue inlet and a small rusty wreck on sand. |
| `tile-15.webp` | Kefalonia: Melissani water cave, a rocky natural oval skylight opens onto brilliant deep turquoise underground lake fringed by dark foliage. |
| `tile-16.webp` | Corfu Old Fortress: terracotta-roofed Venetian coastal fortress with angular ramparts below two high rocky peaks, blue water. |
| `tile-21.webp` | Parga: tiered coral and saffron waterside houses climbing a densely leafy hill with a small ochre castle ruin above. |
| `tile-23.webp` | Aegina: blue-and-white wooden fishing caique beside a little landing and a pistachio tree bearing clusters of nuts. |
| `tile-24.webp` | Athens Airport: distinctive low modern glass terminal, tapered air traffic tower above it and one plain little passenger airplane, no painted livery. |
| `tile-25.webp` | Lavrio: harbor industrial heritage, tall brick smelting chimney and low sawtooth-roof shed beside tiny ore-loading wharf. |
| `tile-27.webp` | Cape Sounion: a few isolated ruined Doric columns, broken lintel, high jagged ochre sea promontory over turquoise waves. |
| `tile-29.webp` | Glyfada: sunny low seaside promenade, a tall curving palm and two pastel striped closed parasols by turquoise bay. |
| `tile-30.webp` | Mykonos: single big traditional white cylindrical windmill, tan conical thatch roof, recognizable radial wooden sail spokes with a few ivory sails. |
| `tile-31.webp` | Naxos: Portara, one gigantic freestanding rectangular ancient marble doorway, open sky within, no wall or roof, low rocky islet. |
| `tile-32.webp` | Paros: small whitewashed cube house with a large cobalt arched doorway, beside it a little kiln and two terracotta pottery jugs. |
| `tile-33.webp` | Santorini: cascading Cycladic white houses and two unmistakable cobalt-blue domes on a dark volcanic cliff, domes plain and bare. |
| `tile-34.webp` | Aegean wind farm: three sleek white wind turbines with three blades each, staggered heights on small rocky outcrop in turquoise sea. |
| `tile-36.webp` | Heraklion: Knossos palace portico, striking red Minoan columns tapering towards the foot, black capitals, ochre horizontal beam, pale stone stair, absolutely undecorated. |
| `tile-37.webp` | Chania: its slender buff Venetian harbor lighthouse tapering to small lantern on stone breakwater with light turquoise water. |
| `tile-38.webp` | Rhodes: medieval palace gate, two massive symmetrical round crenellated towers flanking a tall pointed entrance, golden limestone. |
| `tile-39.webp` | Heraklion harbor: broad low square seaward bastion of Koules fortress, flat crenellations, an empty quay and a plain white mooring bollard, no emblems. |
| `tile-40.webp` | Delphi: ancient mountain theatre, wide descending fan of concentric limestone seating tiers cut into green rocky hillside, circular orchestra below. |
| `tile-41.webp` | Kalambaka: three steep freestanding rounded Meteora sandstone pillars, varied heights above small pines; absolutely no structure on summits. |
| `tile-43.webp` | Ioannina: silvery Lake Pamvotis and small leaf-covered islet with a stone-walled lakeside pavilion, mountains in a compact distant wedge. |
| `tile-44.webp` | Thessaloniki: White Tower, dominant pale cylindrical stone drum with crenellated crown and small cylindrical turret on top, short waterfront promenade. |
| `tile-45.webp` | Thessaloniki port: tall vintage steel harbor gantry crane on rails with ochre brick warehouse and a couple of wood crates. |
| `tile-46.webp` | Kavala: dramatic elevated two-tier Ottoman stone aqueduct arches stepping down toward a terracotta-roofed cottage. |
| `kind-go.webp` | neoclassical Athens bank: four pale columns with an austere triangular pediment, muted blue roof, broad limestone steps and olive shrub. |
| `kind-jail.webp` | little Greek harbor inspection post: whitewashed sentry hut with cobalt shutters and low tiled roof, rope bollard on short empty stone quay. |
| `kind-gotojail.webp` | a small white ferry steaming away from an empty wooden dock, broad blue wake visibly separating boat from dock; only two main shapes. |
| `kind-free.webp` | a single big blue-and-cream beach umbrella shading an empty reclining wooden deckchair on a sandy patch. |
| `kind-chance.webp` | a closed pale blue envelope in three-quarter view with a dark cobalt wax seal embossed with a simple star. |
| `kind-fate.webp` | a folded standing dark cobalt correspondence card with a single ivory crescent moon and fine pale border. |
| `kind-tax.webp` | a small stack of old unmarked ochre coins and a curled pale blue paper receipt, wholly blank. |

**伦敦配色与主体**

Misty London grey-green, red brick, warm Portland stone and muted blue-grey.

| 文件 | 单图主体 |
| --- | --- |
| `tile-1.webp` | Buckingham Palace: symmetrical pale stone palace front with projecting central balcony and dark wrought-iron entrance gates, no heraldry statues or flags. |
| `tile-2.webp` | Sloane Square: rich green square with broad plane tree, small simple round stone fountain, elegant red brick mansion behind. |
| `tile-3.webp` | Victoria Station: exuberant Edwardian red-brick and cream stone railway terminus facade, paired tall square towers, arched central entry and a slice of train shed behind. |
| `tile-4.webp` | Chelsea: Thames-side row of elegant ochre and pink Georgian riverfront houses with an embankment staircase and a low blue houseboat. |
| `tile-5.webp` | South Kensington: a miniature grand Romanesque museum entrance in striped terracotta and cream stone, twin steep-roofed towers and recessed round arch, no sculpture. |
| `tile-6.webp` | Holland Park: quiet Kyoto garden with a low stepped waterfall, boulders, a maple and small wooden footbridge. |
| `tile-7.webp` | Notting Hill: three brightly contrasting pastel terraced houses, pink, lemon and mint, white bay windows, steps and iron handrails. |
| `tile-8.webp` | Paddington Station: Victorian long multi-span iron-and-glass train shed with three great parallel barrel vaults shown end-on, rails emerging. |
| `tile-10.webp` | Soho: intimate West End music venue corner in plum brick, scalloped burgundy awning, rows of warm round marquee bulbs, empty blank surfaces. |
| `tile-11.webp` | London Chinatown: a single freestanding elaborate red Chinese paifang with jade-green glazed roofs, all lintels undecorated, no signboard, no characters, no animals or dragons. |
| `tile-12.webp` | Covent Garden: pale stone neoclassical market hall, long open colonnaded arcade and raised glazed gable over the central hall, small flower barrow. |
| `tile-15.webp` | Hackney: a compact former east London textile mill with crenellated parapet, warm brown brick and large grid windows beside a blue canal lock. |
| `tile-16.webp` | Brick Lane: aged brick industrial brewery with a very tall tapered brick chimney and a sawtooth roof beside cobbled lane. |
| `tile-17.webp` | Shoreditch: compact dark grey warehouse studio with bright geometric mural of broad plain peach, teal and yellow blocks, no lettering or marks. |
| `tile-19.webp` | Tower of London: the White Tower, stocky square Norman limestone castle with four corner turrets, one round, small slate domed roofs, absolutely no finials flags or symbols. |
| `tile-20.webp` | Leadenhall Market: vibrant Victorian covered arcade, oxblood-and-gold iron portal and peaked glazed roof forming a clear cross-shaped collection of arcades. |
| `tile-21.webp` | Cheapside: deep green and cream traditional mercers' storefront with a projecting bowed glass shop window, fabric rolls visible but no lettering or signage. |
| `tile-22.webp` | Saint Paul's Cathedral: iconic broad London pale stone dome with ribbed grey lead roof on a circular colonnaded drum. Lantern capped by a plain smooth round bead, absolutely no cross anywhere, bare pediments, no figures. |
| `tile-23.webp` | Barbican: geometric Brutalist concrete tower with jagged projecting balconies and a terraced low podium beside a small reflecting pool. |
| `tile-25.webp` | Waterloo Station: monumental Portland stone Victory Arch concourse entrance, single deeply recessed arched portal, broad stepped cornice, low rectilinear wing, no sculpture, no flags, blank stone. |
| `tile-26.webp` | London Eye: big upright white cantilever observation wheel, widely spaced enclosed oval capsules, spoke structure on angled A-frame overlooking blue Thames. |
| `tile-27.webp` | Southwark: historic half-timbered circular wooden theatre with open central yard and thatched polygonal roof, blank facade. |
| `tile-28.webp` | Borough Market: dark forest-green Victorian open iron-truss market shed with triangle gable; striped produce awnings, crates of red apples, no labels. |
| `tile-29.webp` | Thames sightseeing boat: one low white passenger river cruiser with vermilion lower hull, glazed cabin, open upper deck and a broad curling blue wake, no branding. |
| `tile-31.webp` | London Bridge Station: a contemporary fan-fold silver steel canopy flaring over a reddish brick viaduct with three arches, visible railway platforms. |
| `tile-32.webp` | Cutty Sark: a single dry-docked historic tea clipper with tall three slender masts, taut ivory sails and dark hull on pale aqua glass cradle, no figurehead or flags. |
| `tile-33.webp` | Greenwich Park: broad rolling grassy hill, diagonal avenue of sweet chestnut trees and a curving path up to the skyline viewpoint, no buildings. |
| `tile-34.webp` | Royal Observatory Greenwich: compact red brick equatorial observatory tower with a large distinctive pale sage onion-shaped metal dome with observing slit, small adjoining pitched roof building. |
| `tile-35.webp` | Thames cable car: two red glazed cable car gondolas on a taut cable facing a tall tapered steel pylon above river water. |
| `tile-39.webp` | Brixton: vivid covered produce arcade with an angular turquoise Art Deco entrance, orange and yellow canvas stalls and fruit crates visible inside. |
| `tile-41.webp` | Clapham Common: octagonal open Victorian bandstand, green pagoda roof, cream iron posts and central steps on a neat lawn. |
| `tile-42.webp` | Battersea: powerful monumental red-brick power station block with exactly four tall cream cylindrical smokestacks, two at each end. |
| `tile-46.webp` | Tower Bridge: two Gothic pale stone bridge towers, high blue steel walkway and twin lifting bascule leaves over a short blue section of Thames, roofs without flags. |
| `kind-go.webp` | classical Portland stone bank building, deep green roof, broad steps, strong pediment and four columns without inscriptions. |
| `kind-jail.webp` | an old-fashioned navy blue London constable's open-front shelter with shallow curved zinc roof, brick low base, short wide proportions and a bench; no sign, no text, no roof lamp, no phone box, no TARDIS. |
| `kind-gotojail.webp` | a red painted London bus lane strip bordered by plain grey cobbles and one big orange-and-cream traffic cone, no road markings or markings of any kind. |
| `kind-free.webp` | Regent's Park: a dark green empty slatted bench beside small still pond beneath a spreading leafy tree. |
| `kind-chance.webp` | a deep forest green envelope with a red wax seal showing a simple star, cream paper fold along the edge. |
| `kind-fate.webp` | a standing folded burgundy card edged with fine old gold, front face shows only one golden crescent moon. |
| `kind-tax.webp` | plain unmarked copper coins and an unfurling entirely blank cream receipt on a dark green ledger with red binding. |

### 伦敦地区徽记

**region-brown.webp**

One round miniature watercolor-and-gouache region emblem for a hand-painted travel board game. Perfect round pale cream #fbf3e2 disk with one thin unbroken #78350F color-matched outer outline. On the disk paint one striking simple a single East End industrial brick chimney and one sawtooth roof, earthy brown. Monochromatic tonal variation with warm ivory accents, decorative painted-paper texture, clean centered silhouette use roughly 78 percent of interior, readable at 16px. Straight-on, perfect circle fills 92 percent of square canvas. Beyond disk genuine transparent alpha. No protrusions. No lettering, people, faces, creatures, flags, logos, numbers or symbols other than the pictured motif.

**region-sky.webp**

One round miniature watercolor-and-gouache region emblem for a hand-painted travel board game. Perfect round pale cream #fbf3e2 disk with one thin unbroken #0284C7 color-matched outer outline. On the disk paint one striking simple Greenwich observatory dome, bright blue silhouette with observing slit. Monochromatic tonal variation with warm ivory accents, decorative painted-paper texture, clean centered silhouette use roughly 78 percent of interior, readable at 16px. Straight-on, perfect circle fills 92 percent of square canvas. Beyond disk genuine transparent alpha. No protrusions. No lettering, people, faces, creatures, flags, logos, numbers or symbols other than the pictured motif.

**region-magenta.webp**

One round miniature watercolor-and-gouache region emblem for a hand-painted travel board game. Perfect round pale cream #fbf3e2 disk with one thin unbroken #BE185D color-matched outer outline. On the disk paint one striking simple single South Bank observation wheel, rose magenta, only eight thick spokes, simple A base. Monochromatic tonal variation with warm ivory accents, decorative painted-paper texture, clean centered silhouette use roughly 78 percent of interior, readable at 16px. Straight-on, perfect circle fills 92 percent of square canvas. Beyond disk genuine transparent alpha. No protrusions. No lettering, people, faces, creatures, flags, logos, numbers or symbols other than the pictured motif.

**region-orange.webp**

One round miniature watercolor-and-gouache region emblem for a hand-painted travel board game. Perfect round pale cream #fbf3e2 disk with one thin unbroken #EA580C color-matched outer outline. On the disk paint one striking simple Battersea power station: strong orange rectangular block and four tall simple chimneys. Monochromatic tonal variation with warm ivory accents, decorative painted-paper texture, clean centered silhouette use roughly 78 percent of interior, readable at 16px. Straight-on, perfect circle fills 92 percent of square canvas. Beyond disk genuine transparent alpha. No protrusions. No lettering, people, faces, creatures, flags, logos, numbers or symbols other than the pictured motif.

**region-red.webp**

One round miniature watercolor-and-gouache region emblem for a hand-painted travel board game. Perfect round pale cream #fbf3e2 disk with one thin unbroken #DC2626 color-matched outer outline. On the disk paint one striking simple a rich red stage curtain parted at the center, West End theatre. Monochromatic tonal variation with warm ivory accents, decorative painted-paper texture, clean centered silhouette use roughly 78 percent of interior, readable at 16px. Straight-on, perfect circle fills 92 percent of square canvas. Beyond disk genuine transparent alpha. No protrusions. No lettering, people, faces, creatures, flags, logos, numbers or symbols other than the pictured motif.

**region-yellow.webp**

One round miniature watercolor-and-gouache region emblem for a hand-painted travel board game. Perfect round pale cream #fbf3e2 disk with one thin unbroken #CA8A04 color-matched outer outline. On the disk paint one striking simple two golden Kensington townhouse facades with prominent bay windows. Monochromatic tonal variation with warm ivory accents, decorative painted-paper texture, clean centered silhouette use roughly 78 percent of interior, readable at 16px. Straight-on, perfect circle fills 92 percent of square canvas. Beyond disk genuine transparent alpha. No protrusions. No lettering, people, faces, creatures, flags, logos, numbers or symbols other than the pictured motif.

**region-green.webp**

One round miniature watercolor-and-gouache region emblem for a hand-painted travel board game. Perfect round pale cream #fbf3e2 disk with one thin unbroken #15803D color-matched outer outline. On the disk paint one striking simple one green tapering diamond-patterned Gherkin tower of the City of London. Monochromatic tonal variation with warm ivory accents, decorative painted-paper texture, clean centered silhouette use roughly 78 percent of interior, readable at 16px. Straight-on, perfect circle fills 92 percent of square canvas. Beyond disk genuine transparent alpha. No protrusions. No lettering, people, faces, creatures, flags, logos, numbers or symbols other than the pictured motif.

**region-blue.webp**

One round miniature watercolor-and-gouache region emblem for a hand-painted travel board game. Perfect round pale cream #fbf3e2 disk with one thin unbroken #1D4ED8 color-matched outer outline. On the disk paint one striking simple an elegant deep blue department store awning curving over a single pale display window, Knightsbridge. Monochromatic tonal variation with warm ivory accents, decorative painted-paper texture, clean centered silhouette use roughly 78 percent of interior, readable at 16px. Straight-on, perfect circle fills 92 percent of square canvas. Beyond disk genuine transparent alpha. No protrusions. No lettering, people, faces, creatures, flags, logos, numbers or symbols other than the pictured motif.

### 单图修订

**希腊 · kind-fate.webp**

Inventory item illustration on transparent alpha. Show ONLY one freestanding folded dark cobalt blue stationery card in a shallow three-quarter view, its front face carries a large ivory crescent moon and a thin pale gold line border. The card occupies nearly the entire square canvas, with a tiny soft contact shadow, visible triangular fold at the rear. Single isolated OBJECT, no setting, no buildings, no house, no scenery, no plants, no other props. Fine warm hand-painted gouache and delicate pencil edges in the style of an antique travel board game. No letters, writing, numbers, seals, faces, logos or other symbols.

**希腊 · kind-tax.webp**

Single inventory icon on genuine transparent alpha background. Only two LARGE objects in frame: a low stack of unmarked gold and copper coins at left and a curling entirely blank ice-blue receipt at right, both equally prominent and together filling the canvas. Some coins leaning on the stack to show circular faces with a simple ring around each. Object study in warm fine gouache, delicate soft pencil contours, slightly elevated three-quarter view and a tiny soft contact shadow. No architecture whatsoever, no ground, no house, no surroundings, no symbolism on coins, no letters, no numbers, no writing or graphics.

**伦敦 · kind-gotojail.webp**

Board game inventory icon: one large terracotta-orange traffic cone with a single cream band, standing on a short isolated wedge of a flat brick-red painted bus lane. One thin strip of gray granite curb at the side explains the road surface. Close up, just these two objects floating as a tiny diorama on genuinely transparent alpha, fully inside a square frame. The large cone occupies two-thirds the height of the icon, the solid red road makes a simple plinth. No environment, absolutely no buildings, streetscape, skyline, clocks, vehicles, signs, arrows, writing, letters, numerals or people. Warm handpainted gouache, softly textured paper pigment, delicate pencil edge, three-quarter elevated isometric view, subtle contact shadow. Simple bold readable silhouette at 40 px.

**伦敦 · kind-tax.webp**

Object-only still life as a board game inventory icon. A prominent squat stack of unmarked copper coins, two round coins leaning against it, and a curling entirely blank cream receipt resting on a small flat dark green ledger with burgundy binding. Only these objects, filling the entire square canvas. Book is closed and horizontal, no writing on any surface. Rich natural handpainted gouache with warm sienna pencil outlines, three-quarter overhead view, tiny soft contact shadow. Isolated on truly transparent alpha. Completely empty surroundings. No buildings, no architecture, no scenery, NO bank, cashier, people, plants, animals, letters, numerals, marks, emblems or signage.
