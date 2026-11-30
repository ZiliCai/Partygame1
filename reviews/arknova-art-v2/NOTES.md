# 《自然方舟》界面美术交付记录

素材路径均相对于 `apps/web/public/assets/arknova/`。字节数取自最终 WebP 文件。

## 文件清单

| 文件 | 像素 | 字节 | 内容 |
| --- | ---: | ---: | --- |
| `actions/cards-ii.webp` | 320×180 | 17,790 | 深海蓝展厅里，园员从发光的动物卡展墙选出长颈鹿卡。 |
| `actions/lg/cards-ii.webp` | 960×540 | 76,850 | 深海蓝展厅里，园员从发光的动物卡展墙选出长颈鹿卡。 |
| `actions/build-ii.webp` | 320×180 | 17,266 | 戴安全帽的园员展示新落成的玻璃穹顶鸟舍，鸟影映在暖铜色穹顶上。 |
| `actions/lg/build-ii.webp` | 960×540 | 76,590 | 戴安全帽的园员展示新落成的玻璃穹顶鸟舍，鸟影映在暖铜色穹顶上。 |
| `actions/animals-ii.webp` | 320×180 | 17,884 | 园员在深绿园门前张开双臂，迎接小长颈鹿和小熊猫。 |
| `actions/lg/animals-ii.webp` | 960×540 | 79,644 | 园员在深绿园门前张开双臂，迎接小长颈鹿和小熊猫。 |
| `actions/association-ii.webp` | 320×180 | 17,092 | 园员与银发同事隔着圆桌握手，旁边摆有无字地球仪。 |
| `actions/lg/association-ii.webp` | 960×540 | 78,372 | 园员与银发同事隔着圆桌握手，旁边摆有无字地球仪。 |
| `actions/sponsors-ii.webp` | 320×180 | 17,492 | 酒红色会场里，园员剪开彩带，赞助人在一旁鼓掌。 |
| `actions/lg/sponsors-ii.webp` | 960×540 | 77,748 | 酒红色会场里，园员剪开彩带，赞助人在一旁鼓掌。 |
| `pz-africa.webp` | 160×160 | 11,028 | 非洲轮廓中的金黄稀树草原与赭色高地。 |
| `pz-americas.webp` | 160×160 | 9,662 | 南北美洲通过中美洲相连，红岩和雨林沿地形分布。 |
| `pz-asia.webp` | 160×160 | 10,954 | 亚洲大陆轮廓内的竹林与青绿山峦。 |
| `pz-australia.webp` | 160×160 | 12,096 | 澳大利亚大陆形状，红土台地与青色海岸。 |
| `pz-europe.webp` | 160×160 | 13,036 | 欧洲大陆形状，冷杉蓝绿山坡与白色雪峰。 |
| `uni-crest-hand.webp` | 160×160 | 9,964 | 深青金边盾牌，摊开的书上方有三张扇形卡片。 |
| `uni-crest-science2.webp` | 160×160 | 8,756 | 深青金边盾牌，两支烧瓶并列，液体分别为青色和金色。 |
| `uni-crest-science-rep.webp` | 160×160 | 9,048 | 深青金边盾牌，一支青色烧瓶旁有一颗金星。 |
| `ico-science.webp` | 128×128 | 6,992 | 青绿圆章上的金色显微镜。 |

总览图 `reviews/arknova-art-v2/overview.jpg`，1000×2686 像素，754,755 字节。

## 自查记录

五组行动卡都由同一张原画分别导出 320×180 和 960×540 两档。总览中的 70×40 样张直接从标准版 WebP 缩小。下表是标准版两面的平均灰度亮度（0–255），便于复核浅底与深底的差异。

| 行动 | I 面 | II 面 |
| --- | ---: | ---: |
| 抽牌 | 145.3 | 89.3 |
| 建造 | 155.1 | 76.7 |
| 动物 | 133.6 | 86.4 |
| 协会 | 139.6 | 84.5 |
| 赞助 | 140.5 | 75.4 |

科研章半透明度 50% 以上的主体包围盒为 112×86 像素；同一阈值下，声望章为 112×88 像素。

所有九张徽记与图标均具有连续透明度，四角全透明。总览底色为 `#f7f3ea`，地块、校徽按 160、48、28 像素排列，科研与三个现有图标按 128、20、16 像素排列。

在 70×40 样张中，五张 II 面的暗背景和金色放射光仍然可见，能与对应的浅色 I 面并排区分。细框角花的形状主要在 320×180 及高清版可见。28px 下仍能凭外轮廓区分地块和校徽；校徽中央分别呈现扇形卡片、双瓶、瓶与星。16px 下科研与声望的外形和占位接近，可凭青绿章面和金色显微镜剪影辨认。按 alpha 值折算，科研章着色面积为约 6,971 像素，声望章约 7,089 像素，相差约 1.7%。

逐图目检了角色、动作、徽记主题和边缘。图中未见文字、数字、字母、国界、经纬线、印章或水印。尺寸、编码、字节上限均已逐文件核对。

## 生成提示词

原画使用内置 ImageGen。下列为各图最终使用的提示词。行动卡以同名现有 `actions/lg/*-2.webp` 为角色和画风参考。科研章以 `ico-reputation.webp` 为质感参考。双烧瓶和烧瓶加星两张使用本批书本校徽作盾体参考。

### cards-ii

```text
Redraw the reference as a completely new, original premium upgraded action illustration for the same zoo game. Widescreen landscape 16:9, full bleed, same Japanese 2D anime cel shading, appealing clean bold silhouettes, same friendly young woman with short dark teal green bob with one curled forelock, golden brown eyes, yellow neckerchief, cream short-sleeve shirt, deep green bib overalls with brass buckles. Keep pose and scene readable at 70 by 40 pixels. Her face and action are large in the middle/lower area. Set the upper left and upper right 22% width by 25% height aside as quiet dark color, except for the slim frame. A single very fine metallic gold rectangular inner border, lightly inset from all edges, tiny elegant leaf corner flourishes. Distinct controlled fan of golden sunbeams radiates from behind the subject against a predominantly dark colored background; a few small gold sparkles. Rich flat darks with selective warm bright areas, minimal scenic clutter. No writing, letters, digits, signage, seals, logos, watermarks, grid lines or national boundaries. Scene: deep midnight marine blue exhibition hall, illuminated curved display wall of several large animal portrait cards behind her; she lifts one featured card from its glowing slot, gazing toward it. Preserve the deep navy space around the wall.
```

### build-ii

```text
Redraw the reference as a completely new, original premium upgraded action illustration for the same zoo game. Widescreen landscape 16:9, full bleed, same Japanese 2D anime cel shading, appealing clean bold silhouettes, same friendly young woman with short dark teal green bob with one curled forelock, golden brown eyes, yellow neckerchief, cream short-sleeve shirt, deep green bib overalls with brass buckles. Keep pose and scene readable at 70 by 40 pixels. Her face and action are large in the middle/lower area. Set the upper left and upper right 22% width by 25% height aside as quiet dark color, except for the slim frame. A single very fine metallic gold rectangular inner border, lightly inset from all edges, tiny elegant leaf corner flourishes. Distinct controlled fan of golden sunbeams radiates from behind the subject against a predominantly dark colored background; a few small gold sparkles. Rich flat darks with selective warm bright areas, minimal scenic clutter. No writing, letters, digits, signage, seals, logos, watermarks, grid lines or national boundaries. Scene: burnt umber and deep copper dusk. The zookeeper wears her orange hard hat and presents a newly completed grand glass-domed aviary with a clearly recognizable bird silhouette in flight inside. Amber ribs catch the light; keep it warm and dark.
```

### animals-ii

```text
Redraw the reference as a completely new, original premium upgraded action illustration for the same zoo game. Widescreen landscape 16:9, full bleed, same Japanese 2D anime cel shading, appealing clean bold silhouettes, same friendly young woman with short dark teal green bob with one curled forelock, golden brown eyes, yellow neckerchief, cream short-sleeve shirt, deep green bib overalls with brass buckles. Keep pose and scene readable at 70 by 40 pixels. Her face and action are large in the middle/lower area. Set the upper left and upper right 22% width by 25% height aside as quiet dark color, except for the slim frame. A single very fine metallic gold rectangular inner border, lightly inset from all edges, tiny elegant leaf corner flourishes. Distinct controlled fan of golden sunbeams radiates from behind the subject against a predominantly dark colored background; a few small gold sparkles. Rich flat darks with selective warm bright areas, minimal scenic clutter. No writing, letters, digits, signage, seals, logos, watermarks, grid lines or national boundaries. Scene: a deep forest green zoo entrance at nightfall. The keeper opens both arms in a welcome to a giraffe calf and a red panda coming through the illuminated gates. Strong distinct silhouettes.
```

### association-ii

```text
Redraw the reference as a completely new, original premium upgraded action illustration for the same zoo game. Widescreen landscape 16:9, full bleed, same Japanese 2D anime cel shading, appealing clean bold silhouettes, same friendly young woman with short dark teal green bob with one curled forelock, golden brown eyes, yellow neckerchief, cream short-sleeve shirt, deep green bib overalls with brass buckles. Keep pose and scene readable at 70 by 40 pixels. Her face and action are large in the middle/lower area. Set the upper left and upper right 22% width by 25% height aside as quiet dark color, except for the slim frame. A single very fine metallic gold rectangular inner border, lightly inset from all edges, tiny elegant leaf corner flourishes. Distinct controlled fan of golden sunbeams radiates from behind the subject against a predominantly dark colored background; a few small gold sparkles. Rich flat darks with selective warm bright areas, minimal scenic clutter. No writing, letters, digits, signage, seals, logos, watermarks, grid lines or national boundaries. Scene: deep plum-purple council chamber at dusk. The keeper reaches over a round table to shake hands with her smiling silver-haired colleague in a purple jacket. A small unlabeled smooth terrestrial globe on a brass stand on the table, no latitude lines or borders. Handshake in central focus.
```

### sponsors-ii

```text
Redraw the reference as a completely new, original premium upgraded action illustration for the same zoo game. Widescreen landscape 16:9, full bleed, same Japanese 2D anime cel shading, appealing clean bold silhouettes, same friendly young woman with short dark teal green bob with one curled forelock, golden brown eyes, yellow neckerchief, cream short-sleeve shirt, deep green bib overalls with brass buckles. Keep pose and scene readable at 70 by 40 pixels. Her face and action are large in the middle/lower area. Set the upper left and upper right 22% width by 25% height aside as quiet dark color, except for the slim frame. A single very fine metallic gold rectangular inner border, lightly inset from all edges, tiny elegant leaf corner flourishes. Distinct controlled fan of golden sunbeams radiates from behind the subject against a predominantly dark colored background; a few small gold sparkles. Rich flat darks with selective warm bright areas, minimal scenic clutter. No writing, letters, digits, signage, seals, logos, watermarks, grid lines or national boundaries. Scene: deep burgundy and dark wine-red reception pavilion with selective gold accents. The keeper is actively cutting a stretched bright red satin ribbon using ceremonial scissors while a silver-haired sponsor applauds. A few long gold streamers tumble. Distinct scissors, ribbon and clear hands.
```

### pz-africa

```text
Single original die-cut board-game token, transparent alpha background. Subject is ONLY the recognizable simplified north-up geographic land silhouette specified below, the coastline itself is the edge, no base disc or rectangular backing. Flat face-on view, thick matte paperboard with continuous single vanilla cream 3–4px keyline at final 160px size and a subtle shallow lower-right shadow. Rounded yet geographically recognizable outline. Fill the silhouette with a restrained stylized opaque gouache landscape vignette, broad overlapping shapes, clean color masses, very few details, entirely clipped inside the coastline. No words, letters, numerals, graticules, political boundaries, labels, emblems or watermarks. One centered token, entire outline visible, equal optical padding. Will be displayed at 28 pixels. The African mainland, broad West African bulge, Horn of Africa and tapered southern tip. Savannah gold, ochre red terraces, one flat-topped umbrella acacia and grass shapes.
```

### pz-americas

```text
Single original die-cut board-game token, transparent alpha background. Subject is ONLY the recognizable simplified north-up geographic land silhouette specified below, the coastline itself is the edge, no base disc or rectangular backing. Flat face-on view, thick matte paperboard with continuous single vanilla cream 3–4px keyline at final 160px size and a subtle shallow lower-right shadow. Rounded yet geographically recognizable outline. Fill the silhouette with a restrained stylized opaque gouache landscape vignette, broad overlapping shapes, clean color masses, very few details, entirely clipped inside the coastline. No words, letters, numerals, graticules, political boundaries, labels, emblems or watermarks. One centered token, entire outline visible, equal optical padding. Will be displayed at 28 pixels. The combined Americas in a single tall recognizable connected silhouette, broad North America, Mexico narrowing into a slightly thickened bending Central American isthmus, attached to South America with Brazil's eastern bulge and tapering Patagonia. Omit small islands. Rainforest green with a few terracotta-red canyon strata.
```

### pz-asia

```text
Single original die-cut board-game token, transparent alpha background. Subject is ONLY the recognizable simplified north-up geographic land silhouette specified below, the coastline itself is the edge, no base disc or rectangular backing. Flat face-on view, thick matte paperboard with continuous single vanilla cream 3–4px keyline at final 160px size and a subtle shallow lower-right shadow. Rounded yet geographically recognizable outline. Fill the silhouette with a restrained stylized opaque gouache landscape vignette, broad overlapping shapes, clean color masses, very few details, entirely clipped inside the coastline. No words, letters, numerals, graticules, political boundaries, labels, emblems or watermarks. One centered token, entire outline visible, equal optical padding. Will be displayed at 28 pixels. Geographic silhouette of the whole Asian mainland, truncated at Urals, Siberia across top, Arabian peninsula, India projecting down in the middle and Indochina peninsula at right, omit scattered tiny islands. A few jade and bamboo green mountains and bold bamboo leaves.
```

### pz-australia

```text
Single original die-cut board-game token, transparent alpha background. Subject is ONLY the recognizable simplified north-up geographic land silhouette specified below, the coastline itself is the edge, no base disc or rectangular backing. Flat face-on view, thick matte paperboard with continuous single vanilla cream 3–4px keyline at final 160px size and a subtle shallow lower-right shadow. Rounded yet geographically recognizable outline. Fill the silhouette with a restrained stylized opaque gouache landscape vignette, broad overlapping shapes, clean color masses, very few details, entirely clipped inside the coastline. No words, letters, numerals, graticules, political boundaries, labels, emblems or watermarks. One centered token, entire outline visible, equal optical padding. Will be displayed at 28 pixels. Geographically recognizable Australian mainland with northern Gulf of Carpentaria, pointed Cape York on the northeast and curved Great Australian Bight in south. Simplify small islands. Burnt orange red-soil desert with a broad mesa and thin coastal turquoise shallows along one edge.
```

### pz-europe

```text
Single original die-cut board-game token, transparent alpha background. Subject is ONLY the recognizable simplified north-up geographic land silhouette specified below, the coastline itself is the edge, no base disc or rectangular backing. Flat face-on view, thick matte paperboard with continuous single vanilla cream 3–4px keyline at final 160px size and a subtle shallow lower-right shadow. Rounded yet geographically recognizable outline. Fill the silhouette with a restrained stylized opaque gouache landscape vignette, broad overlapping shapes, clean color masses, very few details, entirely clipped inside the coastline. No words, letters, numerals, graticules, political boundaries, labels, emblems or watermarks. One centered token, entire outline visible, equal optical padding. Will be displayed at 28 pixels. Recognizable European mainland outline, including attached Scandinavian peninsula reaching north with Norway and Sweden, Iberian peninsula at southwest, Italy's boot pointing southeast; eastern edge at the Urals. Cool spruce blue-teal alpine slopes and a simple snow-white mountain peak.
```

### uni-crest-hand

```text
A single front-facing classic shield-shaped university enamel badge, on transparent alpha. Identical series shape: flat horizontal top with gently rounded shoulders, parallel upper sides then taper into centered bottom tip. Heavy dark petrol teal face, one raised polished gold rim and dark bronze right bevel, restrained upper-left highlight, warm dark outlines. Single large chunky high-contrast central pictogram fills the face. Hand-painted cel-shaded tabletop game icon, very simple frontal view, reads at 28px. No heraldic subdivisions, ribbons, laurels, text, letters, numbers, inscriptions, symbols resembling text, seals or watermark. Entire badge centered. Pictogram: a large ivory open book near the bottom, with exactly three plain unmarked ivory playing cards fanning out above it. All three cards separately outlined, bold silhouette.
```

### uni-crest-science2

```text
A single front-facing classic shield-shaped university enamel badge, on transparent alpha. Identical series shape: flat horizontal top with gently rounded shoulders, parallel upper sides then taper into centered bottom tip. Heavy dark petrol teal face, one raised polished gold rim and dark bronze right bevel, restrained upper-left highlight, warm dark outlines. Single large chunky high-contrast central pictogram fills the face. Hand-painted cel-shaded tabletop game icon, very simple frontal view, reads at 28px. No heraldic subdivisions, ribbons, laurels, text, letters, numbers, inscriptions, symbols resembling text, seals or watermark. Entire badge centered. Central pictogram: exactly two large separate matching laboratory Erlenmeyer flasks sitting side by side, one filled with bright turquoise fluid, one with honey-gold fluid; contrasting pale ivory glass outlines. Edit the provided shield: replace only the central book and cards with the specified central pictogram. Keep the exact shield, proportions, bevel, transparent background and enamel color of the provided image.
```

### uni-crest-science-rep

```text
A single front-facing classic shield-shaped university enamel badge, on transparent alpha. Identical series shape: flat horizontal top with gently rounded shoulders, parallel upper sides then taper into centered bottom tip. Heavy dark petrol teal face, one raised polished gold rim and dark bronze right bevel, restrained upper-left highlight, warm dark outlines. Single large chunky high-contrast central pictogram fills the face. Hand-painted cel-shaded tabletop game icon, very simple frontal view, reads at 28px. No heraldic subdivisions, ribbons, laurels, text, letters, numbers, inscriptions, symbols resembling text, seals or watermark. Entire badge centered. Central pictogram: exactly one large laboratory Erlenmeyer flask with bright turquoise fluid at left and one distinct solid five-pointed golden star at right, balanced horizontally, both oversized and separated by a slim gap. Edit the provided shield: replace only the central book and cards with the specified central pictogram. Keep the exact shield, proportions, bevel, transparent background and enamel color of the provided image.
```

### ico-science

```text
Precise original icon-family edit of the supplied transparent reputation medallion. Keep its horizontally spread silhouette, gold laurel leaves on the left and right, overall proportions, generous transparent padding, same dark outline, flat rounded cel-shading and simple paint treatment. The central circular disc must remain the reference size, about 76% of the overall width; the two low flanking laurel sprigs provide the full width. Replace cobalt blue with deep turquoise teal enamel, replace the large central gold star with a single oversized and very readable GOLD MICROSCOPE pictograph in side profile, simple bold wide silhouette showing slanted tube, stage, curved arm and base, almost filling the central disc. Match footprint of reference and keep both upper corners and background genuinely transparent. Absolutely no star, numbers, text, labels, seal, watermark, symbols resembling writing. Frontal view. UI at 16px. The microscope is the principal feature.
```
