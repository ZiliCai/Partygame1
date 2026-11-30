# 《雾海孤舟》美术交付记录

[查看原尺寸与界面缩略图总览](overview.jpg)

## 素材清单

目录为 `apps/web/public/assets/drift/`。字节数取自最终编码文件，KB 上限按 1,000 字节计算。

| 文件 | 像素尺寸 | 字节 | 画面 |
| --- | --- | ---: | --- |
| `cover.jpg` | 960 × 640 | 132,354 | 五位乘客挤在月下的小艇上。有人握桨，有人回头，右方灯塔的暖光照进海雾；左下是一片深蓝海面。 |
| `char-helmsman.webp` | 384 × 384 | 35,974 | 白胡须老水手戴旧呢帽，胸前托着一盘粗缆绳。 |
| `char-smith.webp` | 384 × 384 | 32,026 | 卷袖的女铁匠穿着棕皮围裙，把方头铁锤扛在肩上。 |
| `char-fisher.webp` | 384 × 384 | 34,162 | 晒黑的渔家戴宽檐斗笠，肩披渔网，手持短竹竿。 |
| `char-medic.webp` | 384 × 384 | 32,040 | 船医戴圆框眼镜，白衬衫外穿深色马甲，胸前挎着皮药包。 |
| `char-teller.webp` | 384 × 384 | 28,940 | 说书人穿紫色长衫，手持收拢的折扇，侧眼打量同伴。 |
| `char-merchant.webp` | 384 × 384 | 32,870 | 行商穿着湿西装，怀抱小皮箱，胸前挂着弯曲的金色怀表链。 |
| `supply-water.webp` | 128 × 128 | 6,372 | 软木塞封住浅蓝玻璃壶，透过壶身可见清水的水线。 |
| `supply-ration.webp` | 128 × 128 | 7,256 | 麻绳束起麦黄色油纸包，开口处露出两块硬饼。 |
| `supply-oar.webp` | 128 × 128 | 4,586 | 原木船桨斜放，宽扁桨叶与圆头握柄形成鲜明轮廓。 |
| `supply-harpoon.webp` | 128 × 128 | 4,148 | 深棕木柄连着带倒钩的铁灰叉头。 |
| `supply-buoy.webp` | 128 × 128 | 7,602 | 红白相间的救生圈，中央镂空。 |
| `supply-medkit.webp` | 128 × 128 | 7,682 | 深红棕色皮药箱带提手，正面缝着一块空白方补丁。 |
| `supply-flare.webp` | 128 × 128 | 4,604 | 信号火炬斜举，橙黄色火焰集中在短柄顶端。 |
| `supply-treasure.webp` | 128 × 128 | 7,876 | 蓝宝石倚在一小堆金币旁，金蓝两色在缩略图里仍可分辨。 |
| `sea-gulls.webp` | 640 × 360 | 43,574 | 船尾望去，海雾开出缺口，海岸和一点灯光从远处显现。 |
| `sea-calm.webp` | 640 × 360 | 26,482 | 月亮在静水里投下倒影，薄雾平贴在水平线上。 |
| `sea-sun.webp` | 640 × 360 | 41,128 | 白日的眩光洒过海面，船上的乘客缩进阴影。 |
| `sea-wave.webp` | 640 × 360 | 41,970 | 墨绿色巨浪从船侧高高卷起，浪尖散成白沫。 |
| `sea-sharks.webp` | 640 × 360 | 41,886 | 近黑色海面泛起同心漩纹，几道暗红反光掠过水下阴影。 |
| `sea-current.webp` | 640 × 360 | 44,020 | 斜向的急流水纹擦过船身，船尾激起碎浪。 |
| `sea-crate.webp` | 640 × 360 | 42,708 | 绳索捆扎的木箱半浮在水面，一只手从船边伸向箱子。 |
| `sea-rain.webp` | 640 × 360 | 43,410 | 斜雨穿过深蓝夜色，乘客举起帽子和杯子接水。 |

共 23 张游戏素材，合计 703,670 字节。

## 红线与显示尺寸复核

- 逐张解码检查尺寸、文件格式与体积。封面为 JPEG，立绘和海况为不透明 WebP，补给为带透明通道的 WebP。八枚图标在 128 px 画布内居中，长边两端各留 8 px 透明边。
- 逐张目检素材画面，未见文字、数字、字母、印章、水印、红十字、动物、兽纹或可辨认的动物剪影。皮药箱使用纯白方补丁。海鸥牌用海岸与灯光提示接近陆地，鲨鳍牌用暗色水纹提示危险。
- 总览在封面缩略图左下试叠白色标题和副标题。六名乘客以 384、56、44 px 排列，可对照帽形、铁锤、渔网、眼镜、折扇与皮箱。八枚补给在奶油底上以 128、24、20 px 排列，可对照桨叶与倒钩叉头的轮廓。海况同时展示 640 px 原图与 300 px 卡面。
- 使用内置 imagegen 按原创场景分别作画。六张立绘在第一版后调整了取景，为头发和帽顶留出空间。界面文字仅出现在总览的叠字示意中。

## 生成提示词

每张图的初始提示词由下面的通用段、对应类别段和分图段依次拼接，以换行分隔。补给图标启用透明背景。

### 通用段

Use case: illustration-story. Original art for a maritime survival board game set around 1910. Hand-painted storybook gouache, blocky brush facets, broken dry-brush edges, substantial matte pigments, warm moon-cream #F3DFAA against sea navy #12324A, mist teal #1E5A7A and worn timber #5A3A24. Convincing period details with expressive economical shapes. Absolutely no writing, letters, numbers, insignia, crosses, decorative symbols, stamps, watermark, borders, animals, animal silhouettes or animal patterns. No likeness of existing game art, no photography or 3D.

### 封面类别段

One edge-to-edge landscape painting, 3:2.

### 乘客类别段

One square portrait. Entire background is a softly graded opaque mist blue, lighter slate teal at top and dark blue teal at bottom, no horizon or objects in background. Center a tightly framed chest-up civilian, head near top with small headroom, face LARGE and readable at 44px, shoulders cropped, characteristic prop crosses the chest. Damp after a shipwreck. Warm light from upper left, deep blue reflected shadows. Expressive angular features and bold shapes; a distinct, sympathetic human being.

### 补给类别段

One single square inventory icon on GENUINE TRANSPARENT background. Fully isolated, entire object visible with a little transparent space all around, tiny soft local contact shadow. Chunky large silhouette, bright light facet, rich shaded side and one crisp glint, very readable when reduced to 20px. Simple painterly shapes, no sticker outlines, no base tile, no scene, no surrounding decorations.

### 海况类别段

One edge-to-edge widescreen 16:9 maritime storybook painting. Consistent viewpoint slightly above and just behind the stern of a very small open wooden rowboat circa 1910. A corner of its weathered timber stern and two or three indistinct seated civilian backs enter along the lower edge, secondary and small, horizon and weather fill most of the frame. Keep main visual information away from outermost top/bottom for a wide crop. NO wildlife, birds, wing shapes, fins or creatures of any kind.

### 分图段

**雾海孤舟（`cover`）**

Moonlit fog sea; four or five early-1900s civilian survivors crowded into a fragile wooden rowboat in the middle-right, drifting diagonally towards a far lighthouse glowing at upper right through a cut in the mist. One rows, another turns their head to look behind; connected but uneasy poses, thin warm rim light on profiles and gunwale. Use sweeping broad broken brushstrokes: muted moonlight in a bank of fog, long quiet bands of green-blue water, occasional creamy glints. Bottom left third of width by quarter of height is uncluttered DARK low-contrast navy water for later white UI title. Visually legible silhouette, intimate and hopeful. No text.

**老舵工（`char-helmsman`）**

A lean elderly helmsman, deeply weathered ochre face, salt-white beard, old slouched navy wool cap, dark pea coat; thick golden coil of ship rope tucked against chest. Steady watchful eyes.

**铁匠（`char-smith`）**

A brawny young Black woman blacksmith with dark umber skin, close cropped curls, broad shoulders, rolled-up cream sleeves and powerful forearms, russet leather apron. A large rectangular-headed iron hammer rests on her shoulder, her hand grips the handle. Forthright gaze.

**渔家（`char-fisher`）**

A sun-browned middle-aged East Asian fisherwoman, broad weathered face beneath a broad ochre woven conical hat, teal work tunic; knotted open-mesh fishing net draped over shoulder, grasping a short plain bamboo fishing rod. No catch or hooks visible.

**船医（`char-medic`）**

A slim young ship's physician with pale freckled skin, auburn hair twisted back, prominent round wire spectacles, white shirt with sleeves showing under a dark ink-blue waistcoat, a plain leather medical satchel on a strap and visible at chest. Perceptive, purposeful expression. Unmarked satchel.

**说书人（`char-teller`）**

A wiry mature Chinese storyteller with an angular narrow face, swept damp black hair, one raised eyebrow and a knowing sideways gaze, plum-colored high-collar long changshan gown, holding a CLOSED folded bamboo hand fan upright close to cheek. Show unmistakable ribs, no decoration.

**行商（`char-merchant`）**

A portly South Asian middle-aged travelling merchant, neatly trimmed moustache, wet carefully tailored moss-brown suit with waistcoat and a curved brass pocket-watch chain on lapel. Hugs a small box-shaped brown leather suitcase to his chest with both arms, wary eyes. No lettering or marks on case.

**清水壶（`supply-water`）**

An old squat rounded aqua-blue glass drinking flask with a thick cork stopper, clean water clearly visible inside. Bulbous pale blue silhouette, tiny white glint. No handle decoration.

**油纸干粮（`supply-ration`）**

One wheat-gold paper ration parcel tied with rough brown twine, open at one end to show exactly two protruding thick hard biscuits. Bold warm golden silhouette, simple clean facets.

**木船桨（`supply-oar`）**

One sturdy wooden rowing oar, broad rounded honey-brown paddle blade and short thick amber shaft. Laid diagonally lower left blade to upper right grip, fills square, entire prop visible.

**鱼叉（`supply-harpoon`）**

One early fishing harpoon as a static inventory object. Single chunky iron-grey barbed head with a backward hook and dark wooden handle, fully visible diagonally across the square, pronounced silhouette. No person, fish or action.

**救生圈（`supply-buoy`）**

One plump red and ivory banded life ring in slight three-quarter view with open transparent center, thick alternating coral red and warm white sections, simple silhouette.

**皮药箱（`supply-medkit`）**

A compact deep reddish-brown leather doctor's case with arched top handle and ONE completely blank square ivory fabric patch centered on front flap. White patch solid, blank and unmarked. No red cross or symbol.

**信号火炬（`supply-flare`）**

One lit handheld signal torch, short old-fashioned dark cylindrical grip at a slight diagonal with a single thick bright orange and yellow flame at the top. No hand, no sparks outside main silhouette.

**金币与蓝宝石（`supply-treasure`）**

Single compact cluster of a few thick gold coins and one large faceted cobalt sapphire nestled against the front of the small pile. Coin faces plain, blank. Strong gold and sapphire blue facets.

**海鸥盘旋（`sea-gulls`）**

Fog opening like a curtain reveals a distant very thin dark coastline and a single tiny golden lighthouse beacon on the headland. Wind brushes long wisps of cloud into the pale opening. Cool teal sea, quiet promise of land. Completely empty sky except for cloud wisps. No birds whatsoever.

**风平浪静（`sea-calm`）**

Still moonlit sea, nearly mirror-flat; large soft cream full moon and its unmistakable reflected disc in blue water, level horizon, low layers of thin fog. Broad quiet horizontal paint strokes. Profound calm.

**烈日当空（`sea-sun`）**

Blinding midday white sun high above an bleached ochre sea, harsh cream glare breaking in brilliant flecks, heat haze bends the horizon. Survivors shrink together in the scant boat shadow. Hot, dry feeling despite the sea.

**巨浪拍船（`sea-wave`）**

A single immense dark jade-green wave heaves up immediately beside the tiny boat, about to curl down, its towering slanted face deeply shadowed, cream sea-foam bursting from the crest. Bold asymmetric shape, urgent sense of scale.

**鲨鳍绕船（`sea-sharks`）**

Near-black sea surrounding the boat, overlapping circular swirls on the water and a few ominous deep claret reflections. Unfocused amorphous patches of darkness below surface, purely abstract pigment washes with NO recognizable body, no points or fins. Unease comes from the rings on the surface and color alone.

**逆流（`sea-current`）**

Powerful countercurrent tugging the rowboat backwards: long parallel diagonal ribbons of turquoise fast water slash across the picture, white trailing torn wakes, water splashing against the stern. Flat fast streaming surface, low horizon.

**漂来木箱（`sea-crate`）**

An old square wooden shipping crate bound with coarse rope floats half submerged immediately beside the boat. Its wet honey-brown slats catch the last light; a single sleeve and hand reach out from the boat, almost touching it. Crate is central focus, quiet lapping water, box unmarked.

**夜雨（`sea-rain`）**

A cold rain squall at night. Distinct thin diagonal streaks of silvery blue rain over dark indigo sea. One person seen from behind raises an upturned brimmed hat and another a plain tin cup to catch fresh water. Resolute quiet relief. Readable vessel silhouettes against rain.

### 六张乘客立绘的二次取景提示词

分别以同一角色的首次生成图作为参考图，再使用以下编辑提示词。

Edit the reference portrait only to widen the framing. Pull back the camera enough to show the ENTIRE top of the head/hair/hat PLUS a band of uninterrupted mist-blue background above it equal to 6–8 percent of the square. Complete any cropped tip of the hat or hair. Center the bust, keep the face large. Preserve identity, expression, prop, costume, colors, painterly gouache texture, simple mist-blue background, and square canvas. No lettering, animals or additions.

### sea-crate 的二次修订提示词

Change only the figures: the reaching person's body and head are ENTIRELY outside the left edge of the frame. Only one cropped damp shirtsleeve, forearm and outstretched hand of that person enter from the edge. Retain two other small indistinct backs low at the opposite corner of the wood skiff if feasible. Keep the rope-bound floating crate as prime focus, preserve worn wood, angle, sea and light, wide gouache landscape. No text, marks or animals.

### sea-rain 的二次修订提示词

Remove ALL distant ships, boats, masts, structures and smoke from the background horizon, replacing with empty stretches of dark stormy water. Preserve the single tiny foreground wooden rowboat, its passengers, upturned hat and cup, diagonal silvery rain, gouache texture, indigo night lighting and wide composition. No marks, text or animals.
