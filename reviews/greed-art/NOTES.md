# 《贪心秘境》卡面美术交付说明

[查看总览](overview.jpg)。右侧八张卡按交付尺寸排列，左上为封面，左下按相同顺序展示 90 × 120 像素的卡面缩略图。从左到右，第一排依次为卡背、宝藏、圣物和滚石，第二排依次为暗箭、熔岩、瘴气和深渊。

## 交付文件与逐图自查

游戏资产位于 `apps/web/public/assets/greed/`。体积取最终文件的实际字节数。表中“通过”表示目视检查了动物及兽纹、人物、人脸、手部、文字、字母、数字、印章、水印和白边，均未发现。既有定稿另注明原图中可见的装饰。

| 文件 | 像素（宽 × 高） | 字节 | 画面内容 | 红线自查 |
| --- | --- | ---: | --- | --- |
| `cover.jpg` | 960 × 640 | 145,678 | 火把照亮砂岩拱门，门内的青碧水晶衬出石坛上的金色星盘。 | 既有定稿。拱门带符号状装饰刻纹，其余项目未见异常。 |
| `card-back.webp` | 240 × 320 | 31,898 | 古铜八芒罗盘嵌入风化砂岩，同心圆与四角菱形构成对称浮雕，金光勾出凸边。 | 通过。罗盘仅有几何分区。 |
| `treasure.webp` | 240 × 320 | 29,752 | 青碧晶簇高低错落，琥珀金宝石聚在石座前沿。下方深褐色石面为角标留出空间。 | 通过。两侧下角均为暗面。 |
| `relic.webp` | 240 × 320 | 29,500 | 发光碧玉环围住鎏金日晷，斜伸的晷针在盘面投下阴影，石坛上方有金色浮尘。 | 通过。盘面以素面同心圆分层。 |
| `hazard-boulder.webp` | 240 × 320 | 21,818 | 暖金火光下，巨石迎面滚过神庙长廊，扬起尘土和碎石。 | 既有定稿。巨石和墙面带符号状装饰刻纹，其余项目未见异常。 |
| `hazard-arrows.webp` | 240 × 320 | 13,050 | 暗箭从两壁交错射出，红色轨迹横贯昏暗石廊。 | 既有定稿。通过。 |
| `hazard-lava.webp` | 240 × 320 | 33,824 | 翻涌的橙红熔岩沿折线贯穿黑曜石地砖，火星从错开的断口溅起。 | 通过。熔岩轮廓沿石板裂口展开。 |
| `hazard-mist.webp` | 240 × 320 | 23,106 | 两尊开裂的古铜香炉一近一远，亮紫烟雾在石廊中翻卷，中央留有一点火光。 | 通过。炉身饰以几何纹带，烟团无具象轮廓。 |
| `hazard-abyss.webp` | 240 × 320 | 24,706 | 石桥从中段断开，碎石坠向青蓝冷光。远端火把勾出对岸入口。 | 通过。断桥和落石的剪影清晰。 |
| `reviews/greed-art/overview.jpg` | 1576 × 720 | 615,003 | 封面、八张卡的原尺寸展示与对应的小尺寸预览。 | 仅拼排交付图，沿用原图装饰，无附加图文。 |

六张新增插画均用内置 ImageGen 根据本项目主题分别生成，画风参考为项目的三张既有定稿。导出后逐张解码核对了 WebP 格式、尺寸和体积，并比对了三份原定稿交付前后的 SHA-256，结果一致。

在 90 像素宽预览中，宝藏的尖晶簇与圣物的圆形玉环仍可区分。熔岩呈橙红折线，瘴气呈紫色烟团，深渊由两截断桥之间的蓝色空隙辨认。

<details>
<summary>六张新图的生成提示词</summary>

每张使用以下共用提示词，随后接上对应文件的画面描述。

Use case: illustration-story. A single original full-bleed vertical 3:4 painting for the sandstone-temple expedition game. Align with the three supplied project references: warm umber recessed blockwork, thick painterly gouache strokes, chipped bevels struck by torch-gold, sculpted volumes, deep clear shadows. Hand-painted storybook illustration. A single dominant, bold visual idea that reads from across a table at 90 pixels wide. Paint right out to all four edges. Use only abstract geometry for decoration. Entirely unlettered: no writing, glyphs, numerals, alphabet, runes, signatures, stamps, logos, watermark or interface. Uninhabited: no figures, faces, hands, creatures, fauna or animal ornament. Never imitate any published board game.

**card-back.webp**

Orthographic face-on view of a symmetrical carved game card reverse. A large, flat eight-point celestial compass rose of dark antique bronze inlaid flush in a weathered umber sandstone slab, concentric stepped rings and diamond-shaped geometric corner inlays. Strong radial and horizontal/vertical symmetry. Fine worn gold only on raised ridges and rims, soft warm light all around the edge. Deep patina and tactile relief, broad calm shapes. The entire designed panel is visible. No directional letters or labels, no landscape, no pedestal.

**treasure.webp**

A rich cluster of luminous blue-green prismatic crystals towers over a small pile of honey amber multifaceted gems on a low, square carved sandstone plinth. Strongly asymmetrical jagged crystal skyline, broad unmistakable bright turquoise facets with warm torch reflections. Close view in an ancient chamber. Let the darker front plane of the pedestal occupy the bottom fifth and both lower corners for later number overlays, leave it plain.

**relic.webp**

A single precious ceremonial astrolabe sundial displayed on a tall stone altar. One continuous luminous translucent jade-green ring surrounds a finely wrought gilt-bronze dial with a prominent triangular gnomon, revealed in an elegant oblique view, mounted upright at a tilt. Golden suspended dust motes over shadowed sandstone architecture, hero object fills center, bold circular silhouette with visible open space. Opulent gold and emerald. Plain concentric rings, no dial labels or tick numbers.

**hazard-lava.webp**

The polished obsidian tile floor of a sandstone temple rips apart, revealing thick incandescent orange-red lava welling up through a broad jagged fissure, a few molten splashes with bright flying sparks. Low view along the hot rift into the hall. Dark angular tiled plates at opposed angles create a graphic contrast with the bright molten rock. A dominant irregular wedge of heat and vivid red-orange, directional brushstrokes convey violent geological motion.

**hazard-mist.webp**

Two clearly separate squat cracked antique-bronze incense burners, each visibly split along its side, stand on opposite ledges of a shadowy sandstone passage. Geometry-only bowl construction, open mouths, no handles shaped like creatures. Thick luminous violet vapor spills out of both bowls and rolls across the path in broad layered billows, lit in the depths by a tiny amber wall torch. The glowing lavender mist is the focal shape, dark plum recesses. Smoke is amorphous, free of silhouettes or faces.

**hazard-abyss.webp**

A broken ancient sandstone footbridge inside a temple spans an immense subterranean rift. High oblique view into the missing middle of the crossing. The near broken bridge end juts from lower left, the separate far broken end leads to a distant torchlit portal at upper right. Individual masonry blocks tumble through the wide gap into a deep indigo abyss illuminated far below by a mysterious cyan-blue radiance. A bold diagonal, lots of visible empty depth, only a little torch gold on the broken sandstone lips. No water, no lava.

</details>
