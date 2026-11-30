# 《煤铁纪元》棋盘核心美术交付记录

[打开总览图](overview.jpg)。上排从左到右是完整底图、西侧河谷原大裁切、东北角原大裁切。下方两行使用同一组最终 WebP，在 `#FFFDF8` 底色上分别按 160px、24px 展示。九列顺序与下表一致。

## 文件核验

游戏资产位于 `apps/web/public/assets/foundry/`。下表记录最终文件的解码尺寸和磁盘字节数。

| 用途 | 文件 | 尺寸（px） | 字节 |
|---|---|---:|---:|
| 地形底图 | `map-base.webp` | 1200×840 | 99,610 |
| 煤矿 | `ind-coal.webp` | 160×160 | 11,862 |
| 铁厂 | `ind-iron.webp` | 160×160 | 11,748 |
| 酒厂 | `ind-brewery.webp` | 160×160 | 11,136 |
| 棉纺厂 | `ind-cotton.webp` | 160×160 | 11,144 |
| 工艺品厂 | `ind-goods.webp` | 160×160 | 11,502 |
| 陶器厂 | `ind-pottery.webp` | 160×160 | 11,468 |
| 煤炭块 | `res-coal.webp` | 128×128 | 7,876 |
| 铁锭 | `res-iron.webp` | 128×128 | 6,184 |
| 啤酒桶 | `res-beer.webp` | 128×128 | 9,596 |
| 验收总览 | `overview.jpg` | 1760×850 | 384,733 |

## 构图与红线自查

- 用内置 ImageGen 分别原创生成十幅图。绘制时参考既有封面的暖阳光色、水粉质感与铜版线条，未使用市售桌游版面、符号或图案作为输入。
- 底图采用正俯视构图，细框、丘陵和两条河谷集中于边缘。中央约 75% 面积的矩形区域实测平均色为 `#F0E6CD`。逐图目检，底图未见城市、房屋、道路、铁路线或罗盘。
- 十张游戏图与总览中均未见文字、数字、字母、罗马数字、印章、水印、动物、人物、人脸或手部。
- 九枚图标均以 cwebp 编码，解码后都含有全透明和完全不透明像素，四角均为全透明。24px 预览中，煤矿保留井架轮廓，铁厂可见倾斜的坩埚与亮橙色铁水，酒厂的横桶和杯子可与资源用立桶区分。棉纺厂、工艺品厂、陶器厂分别以白纱、黄铜齿轮和青碧釉瓶辨认。

## 封面校验

| 核验节点 | cover.jpg 的 SHA-256 |
|---|---|
| 绘制前 | `6ceed7cb98412b6fca1fdcf6dcbce167dda79223097911dd0c9044e2e33dfcf1` |
| 最终导出后 | `6ceed7cb98412b6fca1fdcf6dcbce167dda79223097911dd0c9044e2e33dfcf1` |

两次散列完全一致。

<details>
<summary>绘制提示词原文</summary>

**地形底图**

Original horizontal 10:7 terrain-only antique coloured copperplate survey sheet of the Victorian English Midlands, seen directly from above, flat orthographic full bleed. Central 75 percent of surface: luminous and extremely quiet pale cream parchment #F4ECD8–#EFE4CB, fine subtle rag-paper grain, ample unobstructed playing area. Around just the far periphery: watery pale sage and ochre contour hachures suggesting low hills, especially southwest and southeast corners; two delicate pale blue-green independent meandering waterways confined to the western edge and far northeastern corner. Hand-painted transparent gouache washes in the golden warm light of a period English landscape, exquisite restrained engraving; slim finely ruled double hairline border with restrained geometric engraved corner detailing. No text of any kind, figures, numbers, letters, animals, people, cartouche, compass, seals, graticule, roads, rail, houses, cities, markers, buildings or watermark. Entire flat rectangular map fills image, no rolled paper edges, no tabletop, right way up. Delicate geographic drawing, soft subtle values.

**九枚图标的共用提示词**

Original standalone square game inventory icon, isolated on actual transparent alpha. A cohesive Victorian English Midlands industrial gouache painting, golden afternoon reflected light, warm copperplate contours and restrained hatching, satin paint in broad distinct colour masses, front-facing three-quarter view. Punchy compact silhouette, clear occlusion, fills square, clean perimeter, recognizable at 24 pixels. No backdrop, no scene, no floor, no glow outside the object, no sticker outline, no badge, no lettering, numbers, seals, symbols, watermark, animals, faces, persons or hands.

| 图标 | 追加的主体提示词 |
|---|---|
| `ind-coal.webp` | A cold graphite heap of angular shiny black anthracite in front of a single compact black-iron colliery headframe, one distinctive large winding wheel high on the frame. Charcoal, muted pewter edge highlights. |
| `ind-iron.webp` | A stout dark iron furnace crucible tipped at an angle, pouring a broad short ribbon of incandescent orange-gold molten iron alongside a prominent heavy blacksmith anvil, the anvil's horn very legible. Warm red-orange and dark iron. |
| `ind-brewery.webp` | An oversized dark oak brewing cask lying sideways with riveted brass hoops behind a glass tankard of clear amber beer, ivory froth crest spilling over lip. Oak brown, honey gold. |
| `ind-cotton.webp` | Two thick cream-white spun cotton yarn bobbins wound with soft visible fibre, one prominent pale sky-blue core, paired with a single elongated pointed honey-wood weaving shuttle with brass fittings at their base. White and sky blue read strongly. |
| `ind-goods.webp` | Exactly three distinctly interlocking polished brass spur gears of different diameters, side by side on one deep burgundy-red copper industrial bearing assembly. Bold notched gear silhouettes, glinting ochre faces, oxblood base. No other gears. |
| `ind-pottery.webp` | A large elegant saturated deep teal glazed vase with a smooth unpatterned surface in front of a small distinctive bottle-shaped terracotta brick pottery kiln, tapered chimney. Teal and brick red. |
| `res-coal.webp` | Resource counter: just ONE angular squat shiny black lump of anthracite, large simple geometric planes, subtle cool pewter facet highlights. Dense dark silhouette. No machinery or stand. |
| `res-iron.webp` | Resource counter: just ONE massive low trapezoidal cast iron ingot, cast bevelled slab with broad top and flaring sides. Dark metal with warm reflective orange-copper glints and broad flat top. No engravings, no tool, no base. |
| `res-beer.webp` | Resource counter: just ONE upright plump miniature dark oak beer keg with bright gold hoops, a thin ring of fine white foam at the top around a visible amber beer surface. No glasses or props. |

</details>
