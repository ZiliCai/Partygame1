# 《地产强手》棋盘中庭与卡背

[总览图](./overview.jpg) 左侧按交付尺寸展示三张素材，右侧是同组素材的半尺寸预览。两组均由最终 WebP 解码拼合。

| 素材 | 实际尺寸 | 文件字节数 | 画面内容 |
| --- | --- | ---: | --- |
| [棋盘中庭](../../apps/web/public/assets/monopoly/board-center.webp) | 512 × 512 px | 52,304 | 奶油石材喷泉坐落在浅米黄色石板广场中央。木椅、灯柱和圆灌木沿四角草坪布置，喷泉周围留出低对比度的铺地，供回合、骰子和卡牌提示叠放。 |
| [机会卡背](../../apps/web/public/assets/monopoly/card-chance.webp) | 240 × 160 px | 9,236 | 金琥珀色底上嵌黄铜指南针星芒。长短相间的八道棱面叠在细圆环上，四角以阶梯折线收边。 |
| [命运卡背](../../apps/web/public/assets/monopoly/card-fate.webp) | 240 × 160 px | 6,272 | 皇家靛蓝底衬托银金色八角提灯，金色新月从灯身左后方探出。对称双线细框与机会卡背呼应。 |

## 红线与缩图自查

逐张目检原尺寸与半尺寸图，均未见动物、人物、人脸、手部、文字、数字、字母、货币符号、印章或水印。两张卡背均满幅着色，无白边。缩至 120 × 80 px 后，仍能辨认指南针的长短星芒，以及提灯旁的新月。

三张图均使用内置 imagegen 按原创构图生成。定稿封面仅作色调与玩具材质参考，未取用市售棋盘版式、标志或素材。封面交付前后的 SHA-256 一致。三张 WebP 均通过 webpinfo 检查，按十进制 KB 核算也满足简报上限。

<details>
<summary>绘制提示词</summary>

每次生成均使用以下共通描述，再接对应素材的构图描述。

Use case: stylized-concept. Entirely original asset for a cheerful miniature town property-trading tabletop game. The art direction is hand-painted wooden toys with softly rounded bevels, warm sunlight from upper left, satin materials, restrained ambient shadows. Do not imitate any commercial board game. Absolutely no people, faces, hands, animals, lettering, words, numerals, currency, pseudo-writing, seal, watermark or logo.

**棋盘中庭**

Square 1:1 full bleed illustration of a dollhouse town courtyard seen from high overhead, nearly orthographic. In the exact middle a tiny exquisite pale cream-stone two-tier fountain with a rounded finial and a little pale aqua water, just 14% of picture width. Surround it by a broad bright plaza of warm buttery limestone with very subtle wide paver seams. The central 55% is a quiet pale warm field with generous space for a game overlay. Toward the outer edges, make four shaped lawns leading to the plaza, neat paths, a few miniature honey-wood slatted benches, small lamp posts at the margins, round clipped shrubs and a few soft peach blossoms. Preserve legible little crafted details like the existing toy-town cover. Light airy warm pastels, quiet park. No horizon, board perimeter, cards, tracks or UI.

**机会卡背**

Landscape 3:2 rectangular card-back artwork. Perfectly straight-on orthographic, canvas IS the printed art, full amber to all four edges; square image corners. Rich sunny golden amber lacquered ground with subtle tonal variation. One boldly silhouetted sculpted brass compass rose in the center: an elegant eight-point directional star with alternating broad and short faceted rays, a small faceted central pivot, and a slender open brass hoop integrated behind the rays. The star has no letters, markings or ticks. Diameter about 61% of image height. Spare symmetrical double-line antique frame inset slightly from the edges, with a softly stepped detail at each corner. Thin warm honey-metal border highlights, embossed relief lit from upper left, miniature painted tabletop-toy feeling. Premium simple and readable at 90px. No separate card photographed on a table, no outside space, no white margin, no shadows outside card, no typography, no decorative writing, no other symbols.

**命运卡背**

Landscape 3:2 rectangular card-back artwork. Perfectly straight-on orthographic, canvas IS the printed art, full royal indigo to all four edges; square image corners. Regal indigo satin painted ground, with gentle indigo tonal variation. One beautifully sculpted toy-like octagonal street lantern standing upright, warm honey-lit glass facets, silver-gilt bevels, little domed top and finial. An elegant slim champagne-gold crescent moon curves behind it on the upper left as part of the same central relief motif. Strong silhouette, central motif occupies about 64% of image height. Symmetric spare fine silver-gilt double-line frame inset slightly from edges with small stepped corner details. Directional highlight from upper left. Finely crafted miniature-town game illustration with a gentle nocturnal feel, clear at 90px. No separate card photographed on a table, no outside space or white border, no typography or other symbols.

</details>
