# 《丰饶岛》美术素材

运行时素材位于 `apps/web/public/assets/isle/`。[查看美术总览](overview.jpg)。

## 文件清单

体积按实际文件字节数记录，尺寸单位为像素。

| 文件 | 尺寸 | 字节 | 画面 |
| --- | ---: | ---: | --- |
| `cover.jpg` | 960 × 640 | 166,537 | 蓝绿色海面环绕由六边形田块拼出的海岛，小路连接屋舍与中央城镇，两艘帆船分靠两岸。 |
| `hex-forest.webp` | 260 × 300 | 34,576 | 深绿树冠围住一片苔色林间空地。 |
| `hex-clay.webp` | 260 × 300 | 29,916 | 赭红土层与砖窑围出一块裸露的红土地。 |
| `hex-cotton.webp` | 260 × 300 | 30,740 | 浅绿田垄间点缀着成簇的白棉桃。 |
| `hex-wheat.webp` | 260 × 300 | 34,942 | 金黄麦穗与收割后的浅金麦茬相间。 |
| `hex-ore.webp` | 260 × 300 | 33,430 | 蓝灰岩层间露出木支架围成的矿洞入口。 |
| `hex-desert.webp` | 260 × 300 | 22,716 | 浅黄沙地上散落风化石块与枯枝。 |
| `res-wood.webp` | 128 × 128 | 8,508 | 用绳扎起的原木，切面可见年轮。 |
| `res-brick.webp` | 128 × 128 | 6,710 | 错落叠放的红陶砖。 |
| `res-cotton.webp` | 128 × 128 | 8,494 | 张开的棉壳托着饱满的白棉絮。 |
| `res-wheat.webp` | 128 × 128 | 10,078 | 一束扎紧的金色麦穗。 |
| `res-ore.webp` | 128 × 128 | 9,122 | 深蓝灰色矿石的棱面透出银色金属光。 |
| `sea.webp` | 512 × 512 | 38,854 | 蓝绿色水彩浅海，疏落的波纹随纹理连续平铺。 |
| `bandit.webp` | 112 × 150 | 8,480 | 深色兜帽下探出圆鼻子，披风和短靴构成木雕人形棋子。 |
| `card-back.webp` | 200 × 300 | 27,220 | 深青底色上的海浪、作物与日轮组成几何纹章。 |
| `dev-knight.webp` | 200 × 300 | 24,040 | 披甲的守卫举起一盏暖色灯笼。 |
| `dev-road.webp` | 200 × 300 | 23,278 | 铺到一半的石板路边摆着工具与待铺的石板。 |
| `dev-plenty.webp` | 200 × 300 | 25,330 | 手推车装着金色麦束、白棉花和原木。 |
| `dev-monopoly.webp` | 200 × 300 | 26,100 | 集市遮篷下，货箱和双盘秤摆在摊前。 |
| `dev-point.webp` | 200 × 300 | 23,360 | 晨光照亮海边的石牌坊。 |
| `reviews/isle-art/overview.jpg` | 1560 × 1750 | 807,323 | 全套素材、海面上的十九块拼岛及五个 28 px 资源图标。 |

## 拼接与叠字

- 地块为尖顶正六边形，原尺寸下同一行的水平中心距为 260 px，相邻行的垂直中心距为 225 px，横向错开 130 px。中央直径约 100 px 的区域预留给数字牌。
- 总览中的岛按 3、4、5、4、3 排列，使用林地、棉田、麦田各四块，陶土坡、矿山各三块，沙漠一块。海面预览取自交付的平铺纹理。
- 五张锦囊正面的下三分之一留作游戏文字区。资源图标的第二排以 28 × 28 px 排版，在原尺寸查看总览可核对辨识度。

## 绘制说明

原图使用内置 ImageGen 分别绘制。全套共用水粉与水彩叠色、左上方暖光和简洁剪影。地块以中央空地及外围资源为构图，资源图标采用单件物品的近景，锦囊采用上方场景与下方浅纸色的竖幅构图。

<details>
<summary>查看绘图提示词</summary>

封面采用独立提示词，其余素材依次使用共同画风、对应类别的构图要求及单图主题。

**封面**

Full bleed 3:2 landscape, original gouache board game cover of a sun-dappled island. Composition: an entire compact, roughly round island assembled from nineteen unmistakable pointy-topped regular hexagonal farm and wilderness plots, tiled edge to edge in a clear honeycomb. Looking down from high overhead with a slight oblique angle showing the faces of cottages. EACH plot filled edge to edge with a different parcel: deep jade tree crowns, golden ripened wheat, pale green fields with rows of snowy white cotton bolls, rust-red clay terraces with domed kiln, or angular slate-blue outcrops with a mine. Fine pale footpaths neat along SOME of the edges, softer shifts in land color delineate others. Tiny timber houses at a handful of junctions and one slightly larger clustered tile-roof town near the middle. All land fits in central 72% of the width and 80% of the height. Ample clear teal sea at the top AND bottom. Two tiny sailboats tucked close to coast, some painterly shoreline surf. Luminous watercolor and opaque dry-brush gouache on paper, sophisticated warm coastal travel-poster color, welcoming left-upper sun. A richly illustrated living island, fine irregular painted detail within crisp natural hexagonal parcels. No board numbers, banners, outlines in black, cards, typography, logos, text, animals, fish, birds, borders or watermark.

**共同画风**

Original illustration for a sunny artisan island board game. Traditional opaque gouache, cut-paper-like silhouettes, dry-brush texture and luminous watercolor, delicately layered pigment shapes, warm upper-left light, charming observational detail. No lettering, no numbers, no words, no logos or watermark. Absolutely no animals, birds, fish or animal motifs.

**构图要求**

- 地块 · One point-up regular hexagonal terrain tile, straight overhead map view. Transparent outside the hex, flat painted ground filling entire hex to all six edges with no sidewall or platform. Top and bottom vertices on vertical centerline, vertical left and right sides. Keep middle 38 percent of width a naturally quiet open area of ground, NO artificial circular medallion or outline. Concentrate defining features in irregular clusters toward the perimeter. Strong simple color identity, no buildings unless explicitly mentioned.
- 资源与棋子 · Single isolated inventory icon, centered, bold uncluttered silhouette, tight framing with a little breathing room, transparent background. Three-quarter view, chunky volumes, simple contrast that reads at 28 pixels.
- 锦囊正面 · One full bleed portrait illustration, exact 2:3 aspect ratio. Handmade gouache field-journal print with a sunlit island setting, no frame or border. Composition fits completely within the top two thirds. The artwork gently ends near 65 percent height, lower third is flat pale warm ivory paper, empty for future printed text. No text anywhere.

**单图主题**

- `hex-forest.webp` · Deep viridian forest. Clumps of dense deciduous crowns with individually painted scalloped leaf shapes, some slender larches, dark cool shadows, jade mossy clearing in center.
- `hex-clay.webp` · Terracotta red clay terraces, distinct oxblood and sienna striations around the perimeter, a small round domed brick firing kiln with dark arched opening near the lower right and some stacked bricks. Open red earth in center.
- `hex-cotton.webp` · Light sage green cotton field. Rows of leafy low cotton plants with clearly recognizable puffy three-lobed white cotton bolls and their russet sepals around the edges. Light mint central ground.
- `hex-wheat.webp` · Golden wheatfield. Staggered blocks of dense honey-yellow wheat, ripe heads and narrow harvested furrows, a few bound sheaves at the edge. Center pale golden stubble.
- `hex-ore.webp` · Blue-grey iron quarry. Layered jagged slate outcrops, a timbered mine adit opening on the lower right perimeter, muted silver metallic seams. Open blue-grey gravel at center.
- `hex-desert.webp` · Dry ochre sandy flats, a few widely spaced weathered rocks at one edge and a bare forked sunbleached dead branch at another, subdued sand ripples suggested by broken gouache marks. Predominantly soft pale sand yellow.
- `res-wood.webp` · A tight bundle of three short cut chestnut logs tied with simple tan cord. Chunky circular end grain, deep umber bark.
- `res-brick.webp` · One small staggered stack of three rich terracotta fired bricks, squared edges, brick-red tops and deep russet sides.
- `res-cotton.webp` · One fully open cotton boll with four pillowy ivory lobes and a few pointed brown and muted olive bracts at its base. Clear silhouette, pearl shadow.
- `res-wheat.webp` · One bound sheaf of three stout golden wheat ears, ochre grains and a russet tie, simple bold silhouette.
- `res-ore.webp` · One angular chunky blue-grey iron ore nugget, dark navy facets and two bright silvery metallic seams.
- `sea.webp` · Square full-bleed seamless repeatable quiet teal seawater texture, direct overhead, soft mottled translucent sea-green and light turquoise pigment with sparse delicate short water ripple strokes. Low contrast, nearly uniform hue and illumination across edges, no land, foam clusters, horizon, boats, border, objects or dominant focal point.
- `bandit.webp` · One upright human hooded bandit board game pawn, aspect ratio 112:150. Hand-carved wooden figurine painted in midnight-indigo with a cloak, small asymmetrical hood, comically round nose in shadow, two stubby boots, slightly sheepish friendly posture, visible chisel marks. No weapons. Entire compact figurine visible.
- `card-back.webp` · Single full-bleed vertical 2:3 playing card BACK, original gouache block print. Deep petrol-blue field with a fine warm ivory double rule and an ornamental repeating pattern of sea ripples, cotton leaves, grain and small suns. A handsome central abstract geometric island and sun medallion, two-fold rotational balance. Pattern extends entire card. No lettering or writing.
- `dev-knight.webp` · One kind human island guard in blue-grey lamellar armor raising a warm glowing brass lantern, face visible and simply painted. Terracotta and golden light, slight sea breeze.
- `dev-road.webp` · A half-laid stone lane winding between soft coastal hills, with clearly visible paving mallet, spade and stacked slabs in foreground. Quiet turquoise and sage scenery.
- `dev-plenty.webp` · A rustic handcart fully loaded with sheaves of golden wheat, white cotton bolls in a woven basket and tied wood logs. Sunlit honey-colored harvest landscape. Clear handcart wheel.
- `dev-monopoly.webp` · A coastal market stall with a striped clay-red awning, wooden cargo crates and a prominent traditional brass two-pan beam balance. Abundant wares, no signs or writing.
- `dev-point.webp` · A little freestanding carved stone ceremonial arch, two square pillars and a gently curved lintel framing a view to the sea, bathed in honey-gold morning rays. No inscriptions.

</details>

