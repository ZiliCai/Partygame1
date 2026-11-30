# 《双城对弈》奇观与发展印记

总览按原生像素排列。每座奇观右侧为 150 × 75 面板预览，每枚印记右侧依次为 40 px 和 28 px 预览。印记预览底色为 `#fffaf0`。

## 交付清单

文件位于 `apps/web/public/assets/duel/`。字节数取自最终 WebP。

| 文件 | 名称 | 像素 | 字节 | 画面 |
| --- | --- | --- | ---: | --- |
| `wonder-lighthouse.webp` | 海岸大灯塔 | 480 × 240 | 28090 | 多层白石灯塔立在礁岬，塔火与海上的金色反光上下呼应。 |
| `wonder-gardens.webp` | 云台空中苑 | 480 × 240 | 31930 | 石砌台地逐层升高，藤蔓和花垂过平台边缘，水流沿石阶落下。 |
| `wonder-colossus.webp` | 青铜巨像门 | 480 × 240 | 30122 | 两座铜绿色塔门用高拱梁相连，一艘素帆小船从门下通过。 |
| `wonder-citadel.webp` | 狮心山巅堡 | 480 × 240 | 28880 | 赭红要塞立在山巅，城墙随山脊转折，塔顶挂素旗。 |
| `wonder-library.webp` | 万卷大书库 | 480 × 240 | 31974 | 两侧大理石列柱框住卷轴书墙，高窗的斜光落在木架上。 |
| `wonder-mausoleum.webp` | 白玉纪念堂 | 480 × 240 | 27776 | 白玉方殿坐落在阶梯基座上，四角攒尖的屋顶映着两侧柏树。 |
| `wonder-sphinx.webp` | 风沙狮身台 | 480 × 240 | 17130 | 沙漠石台上立着高低错落的风化几何巨石。 |
| `wonder-circus.webp` | 大竞技圆场 | 480 × 240 | 31756 | 俯瞰椭圆石场，层层看台环绕空旷沙地。 |
| `wonder-harbor.webp` | 千帆黄金港 | 480 × 240 | 30488 | 暮光映亮石砌码头和水面，多艘素帆船沿港湾停泊。 |
| `wonder-statue.webp` | 铁铸凯旋门 | 480 × 240 | 31276 | 城市广场中的深色铁铸凯旋门，中央大拱与两侧小拱形成三孔剪影。 |
| `token-agriculture.webp` | 丰登农政 | 128 × 128 | 9642 | 麦金底上的一束麦穗。 |
| `token-architecture.webp` | 精工巧筑 | 128 × 128 | 8632 | 砂岩橙底上的圆规与直角尺。 |
| `token-economy.webp` | 银号税权 | 128 × 128 | 8948 | 琥珀金底上的一摞素面钱币。 |
| `token-law.webp` | 城邦法典 | 128 × 128 | 7494 | 深青蓝底上的空白卷轴。 |
| `token-masonry.webp` | 石雕市政 | 128 × 128 | 7954 | 大理石白底上的单根石柱。 |
| `token-mathematics.webp` | 几何算学 | 128 × 128 | 8908 | 青绿底上相叠的三角形、圆和方形。 |
| `token-strategy.webp` | 用兵谋略 | 128 × 128 | 7524 | 赭红底上的盾牌与交叉长枪。 |
| `token-theology.webp` | 星象神谕 | 128 × 128 | 8666 | 夜紫底上的八芒星和弯月。 |

## 图面自查

- 按原尺寸和总览缩略尺寸检查了 18 张成图，未见文字、数字、罗马数字、符文、印章或水印，也未见人物、手、脸、人形雕像、动物或动物纹样。
- 青铜巨像门由双塔和拱梁组成。山巅堡使用素旗，风沙石台上只保留几何石块。黄金港使用无花纹的帆，铁铸凯旋门使用几何浮雕。
- 十幅奇观铺满 2:1 卡面。八枚印记采用同一青铜圆环，四角透明。缩到 28 px 后按中心剪影和底色复核。

## 生成提示词

使用内置 imagegen 分别生成 18 张原画。每张的完整提示词为对应组的公共段落加上该文件的专属段落。印记生成时启用透明背景，导出时以丰登农政的青铜圆环统一八枚印记的外缘。

### 奇观

公共段落

> Original full-bleed 2:1 horizontal illustration for a small Mediterranean civilization board-game card. Sunlit gouache illustration with softly faceted painterly planes, cream limestone, matte bronze and luminous colored shadows. Restrained fine paper grain. Strong readable architectural silhouette, centered slightly below middle, simple distant background, warm afternoon light. Frame the entire landmark with comfortable space above and below, compose for 150x75. Paint all the way to the edges. Zero writing, letters, numerals, glyphs, seals, watermark, frame, humans, faces, hands, humanoid statues, animals, animal ornaments or birds.

- `wonder-lighthouse.webp` — A tall tiered white limestone lighthouse on a rocky sea headland, square lower stages and a golden beacon flame on top; ultramarine water reflects warm sunlight. Clear open turquoise sky.
- `wonder-gardens.webp` — Ascending stone terraces form a single stepped hill of hanging gardens. Cascades of trailing green vines and flowering bougainvillea hang from each level, a bright ribbon of water tumbles down a visible stairway. Clear blue sky.
- `wonder-colossus.webp` — Two tall entirely architectural tapering bronze gate towers frame a harbor entrance, joined overhead by one high bronze arch beam. Big simple patinated teal-bronze silhouette, one small empty boat with a plain ivory sail passing through the opening. Smooth geometric towers without sculpture.
- `wonder-citadel.webp` — One red-ochre masonry fortress on a steep rocky mountain summit, walls curling along the ridge; a single plain bronze-colored pennant. Rich terracotta against distant cool hazy mountain peaks. Only austere unadorned stonework.
- `wonder-library.webp` — Interior of monumental cream marble colonnaded great library hall. A high wall of deep wooden cubby shelves filled with neatly stacked unmarked rolled papyrus scrolls. Diagonal golden sunbeams from high clerestory windows. Broad columns frame the luminous shelving as the strong central subject.
- `wonder-mausoleum.webp` — A solitary square white jade memorial hall on a high stepped square plinth, capped by a single pale pyramidal roof, flanked by dark vertical cypresses. Clear strong symmetric pale building silhouette, lavender distant hills.
- `wonder-sphinx.webp` — Desert still life at monumental scale. A huge rectilinear stepped stone platform, on top three abstract wind-rounded geometric sandstone monoliths, one upright rounded cuboid and two shorter separate blocks. All nonfigurative uncarved geometry with smooth blank stone faces. Amber sand drifts, soft ochre dunes, pale peach sky. No suggestion of any creature or head.
- `wonder-circus.webp` — Elevated oblique aerial view of a broad oval ancient stone arena, complete continuous concentric tiers of empty stone seating surround one empty ochre sand oval floor. Emphasize the single legible oval silhouette and cool shadows under arches.
- `wonder-harbor.webp` — Golden dusk in a busy sheltered Mediterranean harbor. Curved stone quays and many moored empty wooden ships with completely plain unmarked cream sails. Group the sails as a clear fan-shaped focal mass above warm gold-reflecting water. No crew.
- `wonder-statue.webp` — A freestanding dark cast-iron triumphal arch in the center of an empty cream stone city plaza. Exactly three openings: the large central round arch and two smaller round side arches. Geometric stepped moldings and spare rectangular bas-relief panels only, no figurative ornament at all. Dark charcoal iron against a pale sunny town.

### 发展印记

公共段落

> Square transparent-background game token, perfectly frontal circular bronze medallion centered with just a small transparent margin. One simple smooth continuous matte antique bronze outer rim with narrow inner highlight, plain flat colored enamel field. A single very bold centered emblem with broad strokes, crisp silhouette, simple warm ivory and dark bronze relief, legible at 28px. Hand-painted sunlit Mediterranean gouache, light from upper left. No drop shadow outside the circle, no lettering, numbers, runes, decorative symbols, seal markings, border ornaments, people, body parts, faces, statues, animals or animal motifs.

- `token-agriculture.webp` — Wheat-gold enamel ground, one tied sheaf of three clearly defined plump ears of wheat.
- `token-architecture.webp` — Sandstone orange enamel ground, a drafting compass crossed with a bold L-shaped right-angle square, both completely unmarked.
- `token-economy.webp` — Amber gold enamel ground, a squat stack of three thick round coins in slight perspective, strongly separated by dark bronze edges, blank coin faces.
- `token-law.webp` — Deep teal blue enamel ground, one open blank ivory scroll with rolled ends and a broad empty center.
- `token-masonry.webp` — Marble-white enamel ground, one single simple fluted stone column with broad capital and base rendered in darker warm gray stone for contrast.
- `token-mathematics.webp` — Teal green enamel ground, an overlapping set of three clean geometric outlines, triangle, circle and square, each clearly visible.
- `token-strategy.webp` — Red ochre enamel ground, a broad simple geometric shield centered over two crossed plain spears. Emblematic silhouettes only, blank shield face.
- `token-theology.webp` — Night purple enamel ground, a crisp golden eight-point star beside a complementary ivory crescent moon; two distinct silhouettes.

## 已有文件 SHA-256 核对

制作前记录素材目录内全部 11 个已有文件及任务书，导出后按相同路径重新读取。表中列出两次计算所得的相同摘要。

| 文件 | 制作前与交付后的 SHA-256 | 结果 |
| --- | --- | --- |
| `card-back.webp` | `370717ffc51c05ff00a09be195d5b694d09d8f17fedb5a0e36d23c8db4a11d04` | 一致 |
| `card-civic.webp` | `735dfd57421ad11d1aa709747b71adc19427083ffb1ab30dc0637e5ad6e91cf6` | 一致 |
| `card-commerce.webp` | `45b17b246dc2cea97b9d49ad727dad96409768ef9e30c8dad748c1335d884a11` | 一致 |
| `card-crafted.webp` | `ca3ad8daf0631729dfa3420a2731602854d912969d7b63e57643ea7d0ea80b5c` | 一致 |
| `card-guild.webp` | `3907cf68b528f26dc4bbd2ce27ac3aeefdaac4f05b2e5adfa7ef0daa557f367e` | 一致 |
| `card-military.webp` | `d6cea5d68ea211b3dc0f1a6c3a365773f172eba5433ade93435cc6745927b3e6` | 一致 |
| `card-raw.webp` | `6c3904677064dfbb58be9ed611d7a704ea4beaa1daa022675180dce8bb85c27d` | 一致 |
| `card-science.webp` | `c9d783c3be424a598d21a6c68e5f3aad8ec5d6b9a945d5137e726c32d7fb0d42` | 一致 |
| `cover.jpg` | `b8ab0412aa5539b0fdc6a6c41eba5b374f6860a3301a4a9a265b033e33e72372` | 一致 |
| `military-track.webp` | `d4bfede4ab31a1e6db87106e6e1ee5678119a459e5bdd8f9550863a948a9301a` | 一致 |
| `wonder-bg.webp` | `8a9dceb9f0234b1320a62238bb7c1ed06d3a993182620a637b10fd110d4ec8e9` | 一致 |
| `BRIEF.md` | `42d4a0da1d86af49cc0d1dbb50575166ce855de4420ab89902cd892b6c9ec9aa` | 一致 |
