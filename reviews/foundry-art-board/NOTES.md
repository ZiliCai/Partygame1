# 《煤铁纪元》底图候选

[查看并排对照](overview.jpg)。上排为两张全图，下排截取两张成品中相同的黑乡区域。特写左上角为成品像素 (632, 782)，宽 770、高 320，按原像素大小排入对照图。以 100% 查看 JPG 即可比较煤层边缘的水粉笔触与铜版排线。

| 候选 | 成品尺寸 | WebP 字节数 | 画面 |
| --- | --- | ---: | --- |
| [A · 暖阳水粉地景](candidates/board-a.webp) | 2400 × 1680 | 677,442 | 左上暖光掠过紫褐色高沼。中央裸煤层与矸石坡由深浅色面塑形，向南过渡为果园和金黄麦田。 |
| [B · 手绘古地图](candidates/board-b.webp) | 2400 × 1680 | 658,102 | 浅色旧纸承托区域淡彩。细排线交代坡向，断续岩纹标出煤层，松林与果园由两种树符区分。 |

## 成品自查

以 1200 × 840 的逻辑画布叠加检查 22 个城市及农庄点、5 个商埠点。每个点同时检查约 150 × 75 的铭牌轮廓和外围约 180 × 100 的范围。检查框仅用于审图。核验以导出的 WebP 为准。

| 检查项 | A · 暖阳水粉地景 | B · 手绘古地图 |
| --- | --- | --- |
| 铭牌位置 | 27 处已核对。中心附近保留大色面，压低笔触和树冠的局部反差。坎诺克农庄边缘仍能看到松林色块，西南牌位保留浅淡果树节奏。 | 同一组 27 处已核对。牌位内纸色和淡彩连续，靠近松林、果园和煤层的牌位仍有淡印线，树符和岩纹在牌间更清楚。 |
| 两条天然河 | 沿西缘可追踪塞文河穿过林谷与峡口。东北有独立的特伦特河，向右上方蜿蜒。两条均呈灰绿色，未见支流或其他水道。 | 西缘与东北各一条细蓝绿河线，均有自然弯曲。河岸双线围合的是同一条河面，未见第三条河或分汊。 |
| 无人造物 | 未见城市、房屋、工厂、烟囱、道路、轨道、运河、桥或船。煤区只有地层和土堆，南部以成行植株表现耕作。 | 未见建筑、交通线、桥船或采矿设施。东南地块用田界与树篱划分，西南以植株小符号表示栽培行。 |
| 边缘、明暗与叠放 | 四边柔暗，暖光与煤区的灰霭保持柔和。奶油色铭牌可与赭褐、橄榄色底区分。 | 四周旧纸色渐深，中央纸面较浅。细棕线和低饱和色洗为深棕字、玩家色和线路留出对比空间。 |
| 文字及制图标记 | 未见文字、数字、字母、罗盘方位字、比例尺、印章或水印。 | 未见文字、数字、字母、罗盘方位字、比例尺、印章或水印。 |
| 人与动物 | 未见人物、动物、人脸或手。 | 未见人物、动物、人脸或手。 |
| 原创性 | 本次原创生成。定稿使用本次水粉初稿及按任务坐标自绘的地貌草图作为输入，未使用市售棋盘、地图或图案。 | 本次从同一张坐标草图独立生成。铜版线描、树符组合及淡彩为本次生成，未使用市售棋盘、地图或图案。 |
| 品牌与商标 | 未见品牌或商标。 | 未见品牌或商标。 |

## 提示词与导出

使用内置 ImageGen。以下保留英文原文。每张定稿使用对应的风格段，随后接上同一段地理与限制提示。A 的水粉初稿使用 A 风格段第二段及共同提示，定稿时加入第一段的校正说明。B 的输入仅为坐标草图。

原始绘图尺寸均为 1499 × 1049。导出时将画面配准到游戏的逻辑坐标，避开西部与东北铭牌调整河道位置，并以羽化蒙版降低牌位纹理反差，最后重采样为 2400 × 1680 WebP。

### A · 定稿风格段

Use input 1 as precise layout underpainting and input 2 as gouache brushwork reference. Rework the terrain painting to match the geographical shapes and both river paths of input 1 exactly, gently rounding the line angles into natural meanders. In particular relocate the conifer stand to the small green shape just above centre of the underpainting. Reduce contrast and density across the painted image for excellent game readability. The painting should breathe, with broad stretches of quiet ground integrated into each region and much less high-frequency detail. Prioritise this layout correction and keep all seven region identities.

Opaque gouache landscape painting. Paint as a skilled board-game illustrator, with tactile, confidently shaped pigment strokes, flat broken-brush edges and a restrained palette of warm English earths. High bird's-eye view looking down at about 60 degrees, level of detail like a hand-painted relief panorama of an entire county, no horizon. Upper-left late afternoon sun casts soft, short shadows below rolling ridgelines. Warm lit planes, muted mauve half-tones, old brass golds, rounded dark sage tree canopies. Balance solid sculptural hill masses and airy stretches of open ground. The Black Country's angular coal strata should be legible against the velvet moors and tender green meadow, but quieter than game pieces. Land fills the sheet right to its softly darkened edges.

### B · 定稿风格段

Transform the input terrain diagram into a restrained antique engraved MAP, like a hand-tinted copperplate impression of a topographical land survey. Exactly follow its shapes and its two river locations, smoothing the bends naturally. No shaded three-dimensional hills, no pictorial landscape: this design should read like pen strokes and handmade surveying symbols on very pale champagne ivory paper. Most of the map is airy open paper, with only a whisper of desaturated colour. The brown coal area should be a warm GRISAILLE wash with a handful of islands of delicate geological engraved striation. Use miniature planimetric tree glyphs, sweeping short tapered hachures and tiny field-boundary ticks. Each engraved mark individually legible and intermittently placed, fine like a pen sketch. Regional washes have disappearing edges. No solid bands or cutoffs. Never outline region boundaries. Design quiet land first and treat engraving as embellishment. Fully inked sheet, edge to edge, without a mat.

An original hand-coloured copperplate survey map on luminous light buff parchment. Perfect orthographic straight-down plan, flat cartography, airy and spare. Large quiet reserves of parchment; delicate transparent washes of dusty lilac, pale sage, warm soot umber and straw gold identify regions. Use tiny fine tapered sepia hachures in carefully placed bands to turn hill slopes, spare engraved coal outcrops, miniature conventional tree glyphs in clusters for woods, light stipple for fruit trees and a few loose field divisions drawn as hedgerows. Small symbols, considerable breathing room, very fine and economical linework. Two narrow muted teal ink river strokes. A faint uneven aged-paper tone along the outermost 3% of all four edges. Polished printmaking, with a warm paper ground extending edge to edge and NO ornamental border.

### 两张共用的地理与限制提示

Create original full-bleed landscape board art for a premium Victorian English Midlands industrial strategy game. Horizontal 10:7 (2400 × 1680). Terrain only. A continuous composition with seven recognisable environments that melt into their neighbours. No horizon or sky. All coordinates below are design guides only, on a 1200 × 840 canvas with origin top left, never draw guides.
Northwest and north middle are heather moors, violet umber, olive, clay hollows and spare rock. The extreme western edge holds a narrow winding grey-green Severn flowing from the top boundary to the bottom, through wooded banks and a steep short gorge around y=380. Thread this river chiefly through the outermost 4% of the board, meandering a little further inland around y=500. A dark green island of pine heath lies near (530,275). The central Black Country stretches across x=255–680, y=305–605: warm soot-umber bare earth, exposed narrow coal seams, rounded spoil mounds, weathered slag and a veil of warm grey haze close to the ground; no smoke columns or mining equipment. Northeast is a wide green meadow valley with a second, entirely separate, slender natural river: a single unbranched Trent curving northeastwards from approximately (705,385) via (750,305), (873,240), (895,153), (1100,143) to the upper-right edge. Southeast has muted honey wheat, sage hedgerows and little woods. Southwest between the western valley and the centre has gentle ochre-green orchard hills, lines of fruit trees and hops suggested by plant rows alone. Those field and orchard rhythms are confined to the south.
Keep the following future plaque footprints exceptionally quiet: a 180 × 100 window around each of (195,82) (445,95) (710,90) (995,95) (430,210) (755,200) (1015,215) (105,250) (355,295) (645,245) (860,315) (1095,355) (148,382) (565,345) (360,455) (575,458) (825,438) (1045,492) (300,565) (605,565) (885,615) (140,652) (400,662) (630,695) (145,760) (415,768) (1050,742). At those locations use softly modulated natural ground of the local colour. Put tiny characterful details in gaps between them. No drawn patches, plaques or cutouts. Exactly two fine, sinuous, muted green-grey watercourses, no forks, lakes, streams or other water. Medium-low contrast, composed to sit behind cream game pieces. Subtle organic edge toning just inside the outer 3%. No humans, animals, faces, hands, buildings, ruins, roads, paths, bridges, canals, railways, boats, fences, structures or equipment of any kind. No symbols of industry. No typography, numerals, letters, compass, scale, cartouche, seal, watermark, framing rules, logos or trademarks. No photography, 3D rendering, HDR or glow.

## 第二轮

[三案并排对照](overview-2.jpg)上排为全图，下排为相同位置的黑乡特写。特写从各自成品的 **(490, 912)** 起，截取 **832 × 384 像素**，以原像素排入 JPG。按 100% 查看，左侧是达德利，右侧是伯明翰。

| 候选 | 成品尺寸 | WebP 字节数 | 画面 |
| --- | --- | ---: | --- |
| [C · 煤烟暖阳](candidates/board-c.webp) | 2400 × 1680 | 779,224 | 金褐色侧光扫过砖墙和瓦顶。沃尔索尔与伯明翰之间，独立炉房的橙光从煤烟下透出。 |
| [D · 夜幕炉火](candidates/board-d.webp) | 2400 × 1680 | 661,220 | 蓝灰色暮光中，烟囱和卷扬架以暗影勾出轮廓。西部峡谷的炉火和厂窗沿烟柱下缘染出一层暗橙。 |
| [E · 维多利亚工程测绘图](candidates/board-e.webp) | 2400 × 1680 | 787,262 | 厚纸上以疏密排线记坡向，以砖红薄彩区分厂房与炉窑。细铸铁花框在四角收进带铆钉的黄铜护片。 |

### 成品自查

从游戏坐标表读取全部 27 个点，与任务给定的 22 处城市及农庄和 5 处商埠逐一核对。在逻辑画布上分别叠放 150 × 75 的轮廓和奶油色实心铭牌，检查中心及露出的建筑，再在代表性点对间试叠浅蓝运河与深色双层轨道。此次检查在静态成品上完成。

| 检查项 | C · 煤烟暖阳 | D · 夜幕炉火 | E · 工程测绘图 |
| --- | --- | --- | --- |
| 27 处城镇与铭牌 | 27 处中心均落在建筑群。黑乡大城的排屋、烟囱和井架从牌边露出，沃尔索尔南面的单体炉房落在两牌之间。 | 27 处中心均有建筑。另在坎诺克林缘校正了农庄，铭牌两侧可见排屋，南缘能看到砖墙。强炉光集中在西峡谷及煤区厂群外围。 | 27 处中心均落入刻绘的城镇。密集工业区的井架、烟柱从上缘露出，小聚落两侧露出砖红屋群。中心保留低亮度屋顶。 |
| 地区与工业设施 | 黑乡的深色矸石堆、卷扬架和高炉集中成片。斯托克和利克有瓶形窑，东北有长条多层厂房，南部风车与谷仓散在田块间。 | 峡谷炉口与黑乡铸造厂最亮，北部陶窑、东北河谷厂窗和南部孤立风车可区分。暖灰煤烟向右上飘。 | 两座北部陶镇有瓶形窑，中央煤区有井架、矸石堆和炉口，东北有多层厂房。南部可见零星谷仓与风车。 |
| 天然水道 | 西缘塞文河沿林谷南下，东北特伦特河在烟霭间蜿蜒。两条灰绿色河道各自独立。 | 西缘与东北各有一条细河，夜色使水面偏冷灰。未见其他水道。 | 塞文河与特伦特河分别以两岸墨线和窄灰绿水面表示。未见支流。 |
| 道路、铁路、运河、桥、船、火车 | 未见上述设施。东南田界可辨为绿篱，城镇之间留出连续地面。 | 未见上述设施。峡谷炉房临水，河面无船，河岸无跨越物。 | 未见上述设施。坡向由成组短排线表示，双岸细线围合天然河面。 |
| 叠层可读性 | 奶油牌与暖褐屋顶分开。浅蓝线穿过黑乡仍明显，深色铁路的浅心线在煤坡处可辨。 | 奶油牌与夜色反差最大。黑乡煤坡和深灰轨道外沿明度接近，此处主要靠铁路的浅色心线辨读。 | 旧纸已压暗，铭牌亮于纸色。深色轨道轮廓清楚，浅蓝水线在浅纸区的反差低于 C、D。 |
| 文字与标记 | 未见文字、字母、数字、招牌、罗盘字、比例尺、印章或水印。 | 未见上述文字或标记。 | 边框和角片仅有花饰与铆钉，未见上述文字或标记。 |
| 人物、动物及品牌 | 未见人物、动物、人脸、手、品牌或商标。 | 未见人物、动物、人脸、手、品牌或商标。 | 未见人物、动物、人脸、手、品牌或商标。 |
| 原创来源 | 以项目自有封面作色彩和笔触参考，以第一轮 A 和本轮城镇坐标草图作构图依据，使用内置 ImageGen 原创绘制。 | 从本轮坐标草图生成夜景，另绘陶窑与局部农庄。 | 从本轮坐标草图生成测绘图，再细化排线、纸色与陶窑。三张均未使用市售桌游棋盘或图案。 |

### 提示词与导出

三张初稿均使用下方各自的风格段，接上共同构图段。首张输入图是在第一轮 A 地貌上按坐标放置屋群的定位草图，C 另附项目封面。随后分别使用整图修订提示，再对利克陶窑作局部重绘。整图原稿为 1499 × 1049，导出时依实际城镇中心配准、重新采样并调整色调。D 的坎诺克农庄在配准后又作局部修订。

#### 共同构图段

Original illustrated game board base art for the English Midlands in the industrial revolution, circa 1830–1850. Full bleed 10:7 horizontal sheet, ideally 2400 by 1680. First image is a spatial underpainting: match exactly the centers and footprints of ALL 27 brick-roof clusters. Replace the crude guide marks by a handsome, continuous, meticulously composed original illustration. Vary the shapes, density, roof pitches and colours organically. Make 7 larger cities noticeably denser; smaller towns are red-brick with pitched roofs, terraces and one or two chimneys. Towns just peek beyond a 150×75 plaque centred on each guide cluster (units for 1200×840), roughly 174×90 each. No visible plaques or guide marks. Paint the town centres as subdued roofs; flames and brightest light only in gaps between towns and on their outskirts. Full terrain to all edges, no horizon, no sky, no visible sun. Varied visual rhythm; legible industrial landmarks from a distance. Scale buildings small enough to show many within each town, with larger individual works nestled at their edges and in gaps. The central and mid-lower Black Country has very distinctive silhouetted black timber pithead winding gear with wheels, coal spoil heaps, iron blast furnaces with copper-orange mouths, ample tall red brick chimneys and cast houses. Dense smudged coal smoke always blown gently to upper right. At the western wooded gorge around 12% across and 45% down, clustered blast furnaces on the ravine sides. At the two north-central pottery towns, distinctive bulbous tapering bottle kilns. In NE river meadows long multi-storey textile mills and brewery malt kilns. Fir heath just above centre. Southeast warm hedged fields, barn and occasional windmill, southwest orchards and hops. Exactly TWO very thin meandering grey-green natural rivers in the reference locations, one at the far western edge and an entirely separate one in the upper right. Banks continuous, empty uninterrupted water, absolutely no crossings. Land between settlements is uninterrupted pasture, coal spoil, woods or moor, with no connecting marks or corridors. Absolutely no roads, streets drawn as bands, paths, railways, tracks, canals, bridges, viaducts, boats, trains, routes or lines between towns. No letters, numbers, signs, labels, compass, scale, seal, logo, watermark, humans, animals, faces or hands. No camera or CGI look, no HDR. Subdued contrasts and a quiet, slightly desaturated ground, suitable for overlaying player routes in charcoal, blue, red, amber and purple.

#### C 的风格段

Paint a richly atmospheric bird's-eye OIL PAINTING, viewed steeply from above at 60 degrees. Second image is the game's cover, STYLE AND MOOD ONLY. Carry its burnished late-afternoon honey light, red brick and velvet-black coal into a county-wide continuous panorama: golden light grazes cornices and rolls over the smudged plumes, chimneys and roofs cast gentle long shadows. Marks have visible paint body and vary from fluid smoke glazes to small decisive strokes for iron, brickwork and slate. Emphasise an evocative lived-in industrial landscape with beautifully observed period architecture at a miniature scale. Soft warm edge vignette in outer 3%.

**整图修订**

Careful LOCAL retouch of THIS EXACT painting, preserving its existing style, lighting, map footprint, all 27 existing towns and two natural rivers. Keep all roofs where they are. Make four small adjustments: (1) move the bright orange glowing furnace at (746,574) in the 1499 by 1049 input off the middle of the Walsall roofs to the gap just south of them around (696,634), surrounded by one small foundry shed, dirt and smoke. Leave subdued slate roofs in its old place. (2) Put a tiny group of two characteristic bulging Staffordshire bottle pottery ovens directly on the right edge of the Leek roofs in the top row near (971,116). (3) Make coal smoke around the central pair of ironworks a little broader and curl gently upwards to the right, lit along its top edges by amber daylight. Hint at the weight of smoky industrial air from the cover; veil some countryside across middle distance. (4) Extend some red-brick terraces along the edges of the towns, to keep a few roofs peeking outside a future central nameplate. No bright highlights on town centres. Keep the fields, riverbanks, and gaps uninterrupted, no roads, paths, bridges, trains, rails, boats or canals, no text or signs, no people or animals. Full bleed 10:7 unlabelled landscape map.

#### D 的风格段

Paint an arresting elevated 60-degree bird's-eye oil-painted NOCTURNE immediately after dusk. Slate-indigo terrain, cool blue-grey rolling meadows, bruised violet shadow and sooty charcoal rooftops. Keep a luminous middle-tone slate ground between towns for charcoal game routes. Dark roofs remain distinguishable. A few intensely ember-orange furnace mouths, pottery fires and tiny warm mill windows punctuate the image; place them at outer works between town centres, mostly in the industrial belt. Plumes of smoke illuminated from beneath with dull copper underbellies, drifting northeast. Deeply atmospheric intimate chiaroscuro, restrained firelight, subtle warm soot in the blue air. No daylight gold fields, no modern illumination, no bright dots all over country. Uneven soft darkened edges in outer 3%.

**整图修订**

Precisely retouch the FIRST image, this exact blue-grey industrial nocturne. The SECOND image is only a settlement location map. Absolutely preserve existing town positions, both natural rivers and edge-to-edge framing. There is ONE MISSING settlement: at (806,306) in the 1499×1049 full painting, which is 53.75% across and 29.17% down, immediately to the right of and slightly overlapping the middle-right edge of the PINE FOREST and below-left of the big existing town at (943,250). Add a distinct little red brick hamlet of terraces, barns, a malt house and low, smoking chimney snug round the centre (806,306), roughly 195×94 in the input pixel units. It must be distinct from the town above. In addition add two pottery bottle ovens to the RIGHT edge of the TOP ROW THIRD town (Leek). Make ember red and orange cast a bit more light onto the smoke above existing foundries, and deepen the cool indigo of the night, keeping the ground a readable slate midtone. The countryside remains unlit. Preserve soft painterly brushwork and the existing miniature scale. No roads, canals, railways, roadways, bridges, boats or vehicles, text, figures or animals. Unlabelled 10:7 game map.

#### E 的风格段

An original Victorian engineer's hand-tinted COPPERPLATE COUNTY SURVEY. Perfectly orthographic, straight-down planimetric terrain with tiny individually ENGRAVED pictorial elevations of period factories and roofs embedded in the plan, no aerial painting. Warm aged buff rag paper, soft drypoint burr, fine umber crosshatching on spoil, delicate hachures following the topography, stippled meadow and trees. Irregular, genuinely architectural groups with tiny terraced roofs; render kilns, headgear, furnace houses and tall stacks in economical but finely articulated line etching. Very restrained transparent tints of brick madder, coal grisaille, dusty copper-orange. Plenty of open warm parchment between local groups of engraver's marks, hierarchy in line weights. Give the entire paper plate an elegant narrow cast-iron ornamental border, four corners capped with riveted aged brass spandrels, subtly patinated, the border inside the outer 3% so it never obscures a town. No title, blank cartouche, scroll, legend or map furniture except the requested border. Hand-pulled Victorian print with visible paper tooth.

**整图修订**

Pull a radically cleaner, more diagrammatic and visibly engraved PRINT from the supplied layout. Keep EXACTLY these 27 town centres in the supplied locations and the slender rivers along the far west and upper right, as well as the narrow cast-iron filigree border with four riveted brass corners. Transform the terrain into A TRUE ORTHOGRAPHIC ENGINEERING SURVEY IN PLAN VIEW with flat, lightly yellowed heavyweight rag paper across 70% of the image. REMOVE THE CONTINUOUS SHADING from the hills. Replace shaded hills with groups of very fine short dark sepia tapered hachures climbing slopes, leaving clear bands of bare buff paper. At this fine resolution strokes are individually defined. Tiny conventional plan-view clusters of trees, extremely light dusty washes of brick-red, cool coal grey and copper to differentiate the works from the quieter land. LOCAL STROKES ONLY, airy like 19th century land surveying. No general brown/yellow all-over grading. Buildings rendered as more diagrammatic rooftop plans with delicate, selective engraved facades and tall furnaces, smoking brick chimneys, pithead gear in the central coal belt, bottle pottery ovens by BOTH the 2nd and 3rd north-row towns (Stoke and Leek), sawtooth roofs and cotton mills on the upper right river, sparse barns and a windmill south. Keep town footprints just wider than 150×75 in 1200×840 units. More dense red brick terraces at Birmingham, Dudley, Walsall, Wolverhampton, Coventry, Stoke and Derby. Place smouldering furnace mouths at the outside edges of works or between roof clusters so town centres are quiet. Thin muted grey-green river curves with intact banks; absolutely NO bridges, crossings, roads, paths, straight tracks, railways, trains, boats, canals or joining lines. Absolutely NO writing, compass, labels, numbers, symbols of annotation, tables, people, faces, animals, letters, signs, scale, watermarks or trademarks. No inset plates. Full bleed horizontal 10:7, 2400 by 1680. Aim for an elegant industrial working survey, visibly distinct from a tonal landscape painting.

#### 三案的利克陶窑局部重绘

A highly local inpainting task. This is a three-panel stacked vertical contact sheet showing three different renderings of one potters' town, in exactly equal horizontal thirds. In EACH of the THREE panels replace the two rightmost houses at about 75% across the entire frame with a pair of unmistakable Victorian pottery BOTTLE KILNS of solid terracotta brick, fat bulbous bases and narrower tapered open flues, about 1.5 times the height of a pitched roof. They are workshops among the houses, visible as plump upright bottle-shaped forms. Left and middle houses and existing chimneys stay as they are. For the first panel, show copper sunlight glancing off kiln brick. For the middle, night-dark brick and a tiny copper red glow at a kiln door. For the last panel, use delicate sepia etched line and a little iron-red watercolour. The outermost margins and terrain must match the input exactly for seamless insertion into a map. Preserve the composition, palette and style of each strip, the exact thirds and aspect ratio of the input sheet, no borders, no words, no new marks. No roads or transport infrastructure, people or animals. No labels.

#### D 的坎诺克农庄局部修订

Restore the architecture of this small Midlands brewery hamlet in a miniature painted nocturnal map. Repaint only the group of brick buildings in the central to lower middle area, centered at 50% width and 55% height, from the front edge of the pine stand towards the creek at right. The source fronts have been distorted: replace them with coherent accurately drawn period farmhouses with straight vertical walls, little gable ends, unbroken slate roofs at a consistent perspective, a modest brick malt kiln with a conical vent, low smoking chimney, a handful of small lit window casements. Expand the low terraced rows on both sides of the town so they occupy about 85% of crop width and 52% of its height. Dense cluster; do not leave an empty centre. Keep the position and miniature scale of the other settlement at the upper right. Match the original oil paint, deep muted blue-grey evening ground and softly warm windows. Strictly preserve the four outer edges, forest, ground and corner of the curving river. No path, road, canal, railway, boat, bridge, animals, humans, letters or signs.
