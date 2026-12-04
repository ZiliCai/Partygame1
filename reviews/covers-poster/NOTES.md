# 六款桌游海报封面

六张原图均在覆盖前逐字节比对并备份到 [old/](old/)。[总览图](overview.jpg) 前两行展示完整封面，末行模拟首页卡片，从每张上下各裁去 50 像素，保留中央 960 × 540 像素。六个标题在裁后均完整可读。

## 成品及文字核对

内置 ImageGen 绘制无字水粉底画，PIL 排字使用「行楷-简 粗体」（Xingkai SC Bold），其中「干瞪眼」定稿改用「楷体-简 粗体」（Kaiti SC Bold）。标题中心在画宽约 60% 处。按最终 JPEG 放大核对各字的字形、数量和顺序，并在首页缩略尺寸复查。

| 封面 | 像素 | 字节 | 标题制作 | 逐字核对 |
| --- | --- | ---: | --- | --- |
| [斗地主](../../apps/web/public/assets/doudizhu/cover.jpg) | 960 × 640 | 172,518 | PIL 行楷 | 斗 · 地 · 主，一致 |
| [掼蛋](../../apps/web/public/assets/guandan/cover.jpg) | 960 × 640 | 172,972 | PIL 行楷 | 掼 · 蛋，一致 |
| [干瞪眼](../../apps/web/public/assets/dengyan/cover.jpg) | 960 × 640 | 179,565 | PIL 楷体-简 粗体 | 干 · 瞪 · 眼，一致 |
| [德州扑克](../../apps/web/public/assets/holdem/cover.jpg) | 960 × 640 | 176,618 | PIL 行楷 | 德 · 州 · 扑 · 克，一致 |
| [五子棋](../../apps/web/public/assets/gomoku/cover.jpg) | 960 × 640 | 173,461 | PIL 行楷 | 五 · 子 · 棋，一致 |
| [中国象棋](../../apps/web/public/assets/xiangqi/cover.jpg) | 960 × 640 | 174,477 | PIL 行楷 | 中 · 国 · 象 · 棋，一致。棋面红「帅」、黑「将」也以 PIL 排入，各一字，已核对 |

## 红线自查

- 人物采用原创圆头卡通造型。斗地主靠三张牌和两位农民交换眼神表现对峙；干瞪眼靠瞪圆的眼睛和偷笑的王牌表现僵局。逐图检查未见真人肖像、可辨认的既有角色、地域或外貌嘲讽。
- 德州扑克使用无面额的彩色游戏筹码。六张图均无现金、钞票、武器、宗教符号、品牌商标或水印。
- 掼蛋保留任务书指定的蛋壳红桃；其他牌背仅用条纹。画内文字限于六个游戏名及象棋棋面的「帅」「将」。
- 五子棋逐颗清点为五黑一白。五颗黑子沿同一条对角线飞出棋盘，白子从后方追赶。

## 定稿提示词

斗地主、干瞪眼、德州扑克、中国象棋使用下列共用段，再接各自的场景段。掼蛋与五子棋分别列出独立定稿提示词。

### 共用段

Use case: illustration-story. One finished full-bleed horizontal 3:2 illustration for a series of six witty Chinese tabletop-game posters. Traditional opaque gouache on warm paper, bold cut-paper-like silhouettes, thick visible bristle strokes, limited layered colors, selective dark contours, directional light from upper left. Original charming round-headed chibi characters where applicable, expressive pantomime readable as a small thumbnail. Flat expressive staging, no 3D, neon, plastic gradient, photorealism, religious symbols, weapons, banknotes, currency, branding or signatures. No typography, letters, numerals, stamps or writing anywhere. COMPOSITION: reserve the UPPER third as continuous quiet background color for a hand-lettered title to be added later centered at x=61%, y=23%. Keep the main visual cluster centered at x=61%, y=61%; keep faces and storytelling details between 30–90% across and 35–83% down. Leftmost quarter is low-detail, integrated into the scene, all important features safe in a central 16:9 crop. No border or blank banner.

### 斗地主

Jujube red with rich golden yellow. A little stage comedy at a rustic table: a plump, proud smiling landlord in a red melon cap holds precisely three playing cards, backs toward us with simple golden striped motifs. Opposite him are two friendly farmers, one in a straw hat, one in an indigo headcloth, exchanging a mischievous sideways glance over their hands of cards. Show all three faces, close enough to read the glances. No hoes needed, no caricatures of any people, no suit marks.

### 掼蛋

A playful hand-painted opaque gouache landscape 3:2 poster, saturated deep dark AUBERGINE PURPLE background across the ENTIRE top half and all margins. An ochre plum tabletop below. Five or six bold blocks of color, lightly textured dry brush on thick paper, warm upper-left light, a polished vintage flat illustration. Star of the show: at 62% across and 60% down a giant pale eggshell stamped with a single bright red heart splits in half on impact, gold yolk splashes, one yellow-and-purple-striped playing card pops upward midair out of the shell. Exactly four tiny round chibi teammates flanking the egg, two on each side celebrating with high-fives. Keep all four people, heart, airborne card and yolk inside a safe central cluster, nowhere near the outer edges. Let them be small to give the egg prominence. Keep top 28% an uninterrupted rich deep purple so the added title later will have breathing room. Leftmost quarter of the picture mostly quiet purple. No text, lettering, numerals, weaponry, cash, banknotes, religious symbols, logos, stamps or suit marks other than the requested red heart. No lettering on the cards. Warm yolk yellow as the accent against DARK PLUM, never a yellow or gold sky.

### 干瞪眼

Dense indigo blue and tangerine. One round-faced cartoon player in an orange jumper holds a fan of lovely striped-back cards at chest height, stuck completely still, eyes comically wide and fixed on the cards, raised shoulders, one bead of sweat. Beside them two little anthropomorphic joker cards giggle behind their hands, their faces drawn as original tiny jesters with caps. Tiny agitation squiggles near the ear. No suit marks, text or numbers.

### 德州扑克

Deep pine green and antique gold. An original round-headed poker-faced character with black sunglasses and a perfectly deadpan flat mouth leans forward, both open hands pushing a dramatic wave of colorful matte clay game chips across a deep green tabletop toward us. Make the chip edges striped cream and ochre, the centers plain, never metallic money. Two overlapping face-down striped cards tucked near their elbow. Bold perspective and a few dry streaks for movement. No suit marks, casino equipment or money.

### 五子棋

A witty Chinese gomoku poster, no words. Landscape 3:2 full bleed. Stylized traditional opaque gouache on tan paper, rich walnut-brown and honey wood, charcoal and chalk. A slanted corner of a traditional wooden square-grid board at bottom, in perspective. The iconic subject is exactly FIVE chunky jet-black round game stones in a tight, straight diagonal formation, all flying up and off the wooden board into the air like a comet towards the right. Stones separated and individually countable, ivory dry brush speed trails, a single little chalk-white stone urgently racing behind the five, motion dashes. Cast ink shadows on the wooden lattice below clearly separate the stones from the board; the flying stones are in mid-air above the lattice. Energetic flat bristle paint, ombre-free, iconic black silhouettes. Compose this flight with the white stone at (39%,76%) and lead black stone at (82%,38%). All stones fully visible, safe margins, reserve upper quarter as simple unmarked warm tan paper for title. Warm light from upper left. No sky, people, figures, writing, hands, numerals, faces, stamps, coins, cash, religious symbols or weapons. Seven or more stones would be incorrect: five black plus one white only.

### 中国象棋

Warm rice-paper yellow, cinnabar red and ink black. A theatrical Chinese chess standoff across a narrow horizontal board river. Two large round thick wooden disk characters standing upright on tiny feet, fists on hips, leaning toward one another: a vermilion-rimmed light wood disk at x=48% and a charcoal-rimmed light wood disk at x=75%. Their circular fronts face the viewer directly and are completely BLANK smooth light wood inside the rim, large enough for single Chinese glyphs to be applied in post. Express their side-eye with tiny eyes ABOVE the disk rim like periscopes, or with body language. Behind them are two small opposing rows of plain wooden pawn pieces. River band left blank. All objects unlettered, no weapons, no seals. Clearly define the disk faces.

## 干字修正

从原始无字底画重新排入「干瞪眼」，三个字统一用楷体-简 粗体。沿用原字号、标题中心、米黄色描边和暗紫色投影，微调「干」的笔形，使上横短、下横长，两横平直，竖笔从上横下方起笔。逐像素比对成品，变化限于标题区域。

分别放大检查三个字，并在 208 × 117 像素的首页裁切缩略图上复核，「干」与「千」可清楚区分。其余五张标题也按相同尺寸复查，未见同类误读。

## 你画我猜

[成品](../../apps/web/public/assets/draw/cover.jpg)为 960 × 640 像素 JPEG，共 173,514 字节。内置 ImageGen 绘制玫红、暖黄的无字水粉底画，PIL 使用行楷-简 粗体排入标题。沿用「德州扑克」的字号和标题中心，米黄色笔画带同色细描边和深玫棕投影。

已在成品上逐字放大核对「你」「画」「我」「猜」。[总览图](overview.jpg)末行并排展示七张 16:9 首页卡片。居中裁切后，四字标题、画板上的小猫、三位抢答者和三个气泡均完整可辨。

画面使用原创圆头卡通人物。气泡内分别为问号、灯泡和对勾，地上散落四支彩色蜡笔。除游戏名外无文字，画内未见品牌、水印、武器、现金或宗教符号。

### 底画提示词

Use case: illustration-story. One full-bleed 3:2 landscape gouache poster illustration for the Chinese drawing and guessing party game. Warm traditional opaque gouache on rough paper, chunky flat shapes, selective dark warm contours, lively bristle marks, upper-left light. Strong raspberry ROSE PINK background, buttery golden yellow highlights. Upper 32% must be quiet uninterrupted raspberry paint for a title to be added separately. Stage the action closely grouped in the middle-right, with the leftmost quarter mostly quiet and generous safe margins. In the lower middle one original round-headed chibi artist proudly holds up a big slightly tilted rectangular cream sketch board facing the viewer. Its only drawing is a hilariously wonky little cat in thick naive crayon lines with two uneven triangle ears, mismatched dot eyes, three crooked whiskers and a lopsided curly tail. On the right three distinct delighted little round-headed guessers scramble to raise their hands, looking at the drawing. Above them are three small graphic bubbles, one containing just a question mark, one a light bulb icon, one a check mark. A few chunky colorful wax crayons lie scattered at their feet. Make the cat drawing instantly readable at thumbnail size. Keep board, faces, bubbles, and crayons between 34% and 88% of canvas height. Broad painted ground shadows. No lettering, words, numbers, caption, speech text, logos, watermarks, frame, weapons or money. Flat hand-painted storybook poster, no 3D effects.
