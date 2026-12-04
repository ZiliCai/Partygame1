# 自然方舟 · 园区地图图标

目录为 `apps/web/public/assets/arknova/`。表中顺序与总览的小尺寸行、地形行从左至右一致。

| WebP 文件 | 尺寸（px） | 字节 | 圆底 | 图案 |
|---|---|---:|---|---|
| `bonus-money2.webp` | 128 × 128 | 6566 | — | 两枚叶纹金币并排轻叠，两张币面均可见。 |
| `bonus-money5.webp` | 128 × 128 | 6568 | — | 侧视五层高币摞，右侧斜靠一枚叶纹币。 |
| `bonus-money10.webp` | 128 × 128 | 9206 | — | 鼓起的麻布钱袋，绳结上方露出金币。 |
| `bonus-clever.webp` | 128 × 128 | 5376 | — | 金色粗弧箭从右向左越过绿色竖牌。 |
| `bonus-multiplier.webp` | 128 × 128 | 5994 | — | 橙色厚纸板圆片，两颗等大的金色五角星并排。 |
| `bonus-sponsor.webp` | 128 × 128 | 8758 | — | 蓝底金边卡背，右下角叠一枚金币。 |
| `map-build2.webp` | 128 × 128 | 5324 | #B7791F | 两排错缝砌砖，上方留空放粗上箭头。 |
| `sp-tower.webp` | 128 × 128 | 6588 | #6B4F2A | 四脚木架托起高位平台，上方小尖棚。 |
| `sp-outdoor.webp` | 128 × 128 | 6810 | #4F8A3A | 圆冠大树占主体，树下右侧一段矮栅栏。 |
| `sp-restaurant.webp` | 128 × 128 | 6986 | #B8562E | 展开的遮阳伞下有圆桌，左右各一把椅子。 |
| `sp-harbor.webp` | 128 × 128 | 6618 | #2F6E8F | 侧视货船，甲板方箱与船身下方一道波浪。 |
| `sp-institute.webp` | 128 × 128 | 6654 | #0E7490 | 圆顶楼前放锥形烧瓶，瓶颈留出负形。 |
| `sp-starhill.webp` | 128 × 128 | 7216 | #7A4FB0 | 低缓圆丘上方一颗大五角星，星后两道斜光。 |
| `sp-icecream.webp` | 128 × 128 | 6744 | #D9608A | 两球叠起，各球与锥形甜筒之间留弧形间隙。 |

## 奖励物件提示词

六张物件分别用内置 ImageGen 生成。每张使用以下共用提示词，再接对应的主体提示词。导出时按主体边界等比缩至最长边 112 px，居中并加极淡投影。

> Square original board game map icon, isolated on true transparent ground. Occupy most of frame. Warm opaque gouache, broad simple painted planes with restrained paper grain, 2–3 tones, warm brown contour, light at upper left. Graphic chunky shapes legible at 20px. No letters, text, digits, symbols of currency, brands, hands, human figures, card suits, scene, watermarks or frame.

- `bonus-money2`　Exactly TWO overlapping gold coins side by side almost front on, each embossed with a single simple leaf sprig, clearly showing both faces.
- `bonus-money5`　A tall single stack of five gold coins seen almost from the side, with one round gold coin embossed with a single leaf leaning against its right foot. Stack must look tall.
- `bonus-money10`　A plump warm tan burlap purse with an open cinched mouth brimming with three big gold leaf-embossed coins. Bold sack silhouette.
- `bonus-clever`　One upright deep green playing card with gold border; above and partially overlapping the top a single thick golden curved arrow arcing over the card FROM RIGHT TO LEFT, prominent arrowhead pointing to the left. Card back plain.
- `bonus-multiplier`　One thick orange cardboard round token, face nearly frontal, displaying exactly two identical large solid golden five-pointed stars SIDE BY SIDE, flat punchboard edge.
- `bonus-sponsor`　One blue-backed playing card, slightly tilted, plain inset gold border, a single big leaf-embossed gold coin overlapping its bottom right corner.

## 圆徽章绘制说明

绘制关键词为「指定实色圆底、较深同色窄外圈、居中奶油白粗剪影」。逐枚造型见清单最后一列。沿用现有建筑徽章的圆形尺寸与边缘处理，以原创几何轮廓直接绘制，用 #FFF7E6 填色，抗锯齿缩采样后无损导出。

## 红线与小尺寸自查

- 逐图目视检查，14 张图标均无文字、数字、字母、水印、人物、手、宗教符号、武器、品牌标识、扑克花色及市售桌游标志。图注仅在评审总览中出现。
- 在浅奶油底上检查 20 px 和 26 px 两档。金币数量用横向双币、高摞、袋形区分；瞭望塔靠高脚平台区别于休憩亭，户外区保留大树冠以区别于围栏，商业港以货船为主形。
- 总览下半部逐列对照四种原有地形纹理。六角格宽 60 px，图标框 24 px，奖励物件下垫直径 30 px 的 #FFFDF5 圆片。
