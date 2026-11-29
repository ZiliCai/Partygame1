# 《阿瓦隆》美术交付说明

[查看总览图](overview.jpg) · [打开成品目录](../../apps/web/public/assets/avalon/)

17 张游戏素材合计 536,189 字节。下表记录最终导出文件的实测值，1 KB 按 1,000 字节计算。

| 文件 | 尺寸（像素） | 字节 | KB | 画面内容 |
| --- | ---: | ---: | ---: | --- |
| `cover.jpg` | 960 × 640 | 166,307 | 166.3 | 彩窗天光与烛光落在橡木圆桌上。蓝金圣杯居中，交错礼仪剑和两色令牌分置杯前，两侧悬挂王冠星芒旗与荆棘旗。 |
| `card-back.webp` | 200 × 300 | 27,618 | 27.6 | 午夜蓝与暗红几何花纹环绕古金圆桌星盘，两把长剑交叠于盘心。 |
| `role-merlin.webp` | 200 × 300 | 26,240 | 26.2 | 梅林身披金星蓝袍，白须映着木杖与预言水晶球的微光。 |
| `role-percival.webp` | 200 × 300 | 26,116 | 26.1 | 派西维尔披象牙白斗篷、按剑仰望，身后薄雾中亮起两颗相似的金星。 |
| `role-servant.webp` | 200 × 300 | 25,378 | 25.4 | 忠臣身穿蓝金十字罩袍，在日照石拱下举剑持盾。 |
| `role-assassin.webp` | 200 × 300 | 24,662 | 24.7 | 刺客藏身绯红兜帽下，侧目戒备，手中匕首在烛影中泛光。 |
| `role-morgana.webp` | 200 × 300 | 24,698 | 24.7 | 莫甘娜薄纱半掩面容，酒红与紫色衣料衬出指尖的绯色幻光。 |
| `role-mordred.webp` | 200 × 300 | 27,726 | 27.7 | 莫德雷德头戴黑铁尖冠，胸甲上的荆棘金属纹在绯红雾气中显现。 |
| `role-oberon.webp` | 200 × 300 | 26,698 | 26.7 | 奥伯伦戴古铜面具，裹着深青暗红斗篷，在石廊中提起一盏青灯。 |
| `role-minion.webp` | 200 × 300 | 25,730 | 25.7 | 爪牙穿黑铁锁甲与暗红罩袍，持火把和短剑守望城堡暗处。 |
| `token-success.webp` | 128 × 128 | 13,016 | 13.0 | 任务成功。古金镶边的钴蓝圆盘托出金色圣杯。 |
| `token-fail.webp` | 128 × 128 | 10,132 | 10.1 | 任务失败。断裂的炽红长剑斜贯深绯圆盘，外沿为黑铁色。 |
| `token-crown.webp` | 128 × 128 | 11,448 | 11.4 | 队长。厚实鎏金王冠靠高低错落的冠尖形成独立轮廓。 |
| `token-lady.webp` | 128 × 128 | 11,880 | 11.9 | 湖中仙女。银蓝水镜中，一只手自涟漪间举起圣剑。 |
| `token-approve.webp` | 128 × 128 | 11,958 | 12.0 | 赞成。暖白象牙石圆章中央镶嵌金星，橄榄枝围合其下。 |
| `token-reject.webp` | 128 × 128 | 10,920 | 10.9 | 反对。暗铜交叉封印压在炭黑曜石圆章上。 |
| `table.webp` | 512 × 512 | 65,662 | 65.7 | 暗暖棕色桌纹，木纤维和细碎的纸石肌理融在低对比的底色里。 |

## 总览图读法

`overview.jpg` 为 1200 × 1424 像素，792,051 字节。首行左侧是封面，右侧是圆桌底纹的 2 × 2 平铺效果。接下来一行依次为牌背、梅林、派西维尔、忠臣，再下一行依次为刺客、莫甘娜、莫德雷德、奥伯伦、爪牙。角色牌共用细金边，底部的羊皮纸区域供游戏界面叠加名称与阵营。

底部六列从左到右为任务成功、任务失败、队长、湖中仙女、赞成、反对。每列上方以 128 × 128 像素展示，下方以 28 × 28 像素展示。按原始尺寸打开总览图即可比较。六张游戏令牌均保留透明通道。

## 制作记录

使用内置 ImageGen 分别创作各幅原画。角色牌导出时统一细金框，令牌从透明 PNG 缩放为 WebP，圆桌纹理沿两个轴交叠融合以连续平铺。封面的圣杯、交错长剑与令牌位于中央，适配 4∶3 和 16∶9 居中裁切。

<details>
<summary>原画生成提示词</summary>

各图使用共同画风与约束，随后接对应的单图描述。角色和令牌另附各自的构图要求。

**共同画风与约束**

Original artwork for a private Arthurian party board game. Warm hand-painted gouache with translucent watercolor washes, fine lively dark-brown contour lines, luminous touches of antique gold and subtle cold-pressed paper grain. Medieval craftsmanship, inviting storybook lighting. No text, letters, numerals, runes, pseudo-writing, signatures, watermarks or logos anywhere. Absolutely no animals or animal shapes anywhere, including heraldry, carvings, jewelry, shields, pommels and clothing; use only straight geometry, stars, plants and abstract metalwork. New composition independent of any commercial game.

**角色构图**

A single vertical 2:3 full-bleed portrait card, no outer margin, no frame (a uniform thin gold border is applied in production). Upper two thirds: one expressive half-length figure, enlarged face, hands and characteristic props, head near top with a little air above. Bottom one third: the painting trails off in a loose natural watercolor wash by the 68% line into pale warm cream parchment, entire lower 30% quiet and nearly blank, all important features above. No plaque, boxes, scrolls or graphic placeholders.

**令牌构图**

Single straight-on centered medieval tabletop token on truly transparent background, no surface, cast shadow or backdrop. Square composition with token fully visible, 5% transparent margin on all sides. Make the central device fill the token; its bold silhouette and light-dark separation must read at 28 pixels. Restrained bevels and painted edge highlights; no tiny decorative clutter.

- `cover`　Wide landscape 3:2 full bleed storybook cover illustration. Inside a medieval stone round-table hall, shafts of geometric stained-glass daylight meet warm golden candlelight. A heavy carved oak round table dominates center, viewed three-quarter from above. On the table, a glowing gold and royal cobalt chalice, a pair of crossed ceremonial longswords and a few cobalt-gold and crimson stone disc counters. Cobalt-gold and crimson-black cloth banners in the background use only geometric stars, simple crowns or thorn ornament. Center all essential scenery within safe area for both 4:3 and 16:9 crops. Empty hall, atmospheric and inviting.
- `card-back`　One full-bleed vertical 2:3 card back. Original symmetrical medieval geometric pattern in midnight blue interwoven with deep red; central emblem a round antique gold circular round-table astrolabe with two crossed swords. Eightfold compass tracery and radially divided seats of a round table; rich painted metal and ink on paper, clear hierarchy. Ornament from top to bottom, absolutely no textlike marks or astrology symbols, center the emblem. A slender antique golden border.
- `role-merlin`　Merlin, kind elderly white-bearded court mage with thoughtful warm eyes, cobalt robes embroidered with small gold stars, holding a softly glowing star-tipped wooden staff and translucent crystal divination sphere. Blue and gold firefly-like flecks of light, moon-white illumination in cobalt shadows.
- `role-percival`　Percival, earnest young clean-shaven knight with short chestnut curls in silver-blue light armor and an ivory mantle, one hand resting on a sword hilt near his chest. Two distinctly separated and similar golden starbursts shine through cool cobalt mist behind his shoulders.
- `role-servant`　A seasoned broad-faced royal guard in a cobalt tabard bearing a simple geometric gold cross, open-faced steel helmet, shield held close and upright sword, warmed by sun streaming through a stone arcade. Assured, approachable gaze.
- `role-assassin`　Mysterious human assassin in deep crimson and charcoal hooded cloak, a watchful eye visible beneath the hood, holding one ornate dagger at chest level catching a sliver of cool light, candles flicker in the dark-red background. Poised, no violence depicted.
- `role-morgana`　Morgana, enigmatic adult sorceress in wine-red and violet with antique gold piping and a sheer veil partly obscuring her face. Above her raised fingertips floats a single luminous illusion sphere like a scarlet flame with a star at its heart. Candlelit plum shadows.
- `role-mordred`　Mordred, imposing mature lord with black iron pointed geometric crown, stern clearly visible face, blackened plate armor etched with thorn vines, crimson mantle, one side dissolving into dark wine-red fog.
- `role-oberon`　Oberon, solitary human stranger with a smooth antique bronze human-faced mask and deep teal and muted dark-red cloak, raising one dim cyan lantern beside his chest; lonely, cold stone corridor with distant burgundy shadows. Distinctive quiet upright pose.
- `role-minion`　A vigilant castle sentry in a dark crimson surcoat and black iron chainmail coif with face visible; carries a bright burning torch and short sword at chest height, peering sideways from the castle shadows. Firelight, soot black and wine red.
- `token-success`　Round royal cobalt enamel game disc, antique gold rim, single large luminous gold grail cup in the middle. Broad bowl, stout stem, simple silhouette.
- `token-fail`　Round deep-crimson enamel disc with black iron rim, one broad broken glowing scarlet sword, its two pieces separated visibly over a dark stylized flame. Bright salmon cut edge and diagonal broken sword dominate.
- `token-crown`　Thick solid gilded three-dimensional antique king's crown in frontal view. Contour is the crown itself, three prominent rounded points; broad warm yellow-gold mass, raised center and polished antique edge, small amber inlay. No disc behind it.
- `token-lady`　Silver-blue circular lake mirror enclosed by a simple silver rim. In its center, a moonlit hand rises from two horizontal water ripples grasping one upright silver sword, bold silhouette, moonlit steel against deep blue-green water.
- `token-approve`　Bright warm ivory stone circular seal, a single large gilded eight-pointed star over a minimal curved pair of olive branches. Star center reads in ochre against cream. Simple bevel.
- `token-reject`　Dark charcoal obsidian circular seal with a single broad raised crossed copper X consisting of two blunt metal sealing bars. A cool black face against burnt copper highlights; very clean decisive silhouette, no letters or script.
- `table`　Square seamless tileable tabletop material swatch viewed directly overhead, full bleed. Muted warm dark umber, soft stone and aged oak fibers under a worn parchment-like wash, quiet fine pores with subtle diffuse watercolor grain. Low contrast, even exposure all over, no spotlight, borders, seams, distinct knots, illustration or objects. Texture should repeat unobtrusively in all directions.

</details>
