# 第一批成长徽章

本批共 10 枚，使用内置 ImageGen 逐枚绘制。画风参考南京地区徽记的奶油底、紧凑构图和水粉笔触。第二批“子夜”使用座钟，本批“长夜”保留新月与烛台的剪影。

## 导出与缩图核对

所有 WebP 均为 160 × 160 像素，圆章直径约 148 像素，圆外透明。总览直接读取交付的 WebP，在页面底色 `#F7F3EC` 上依次展示 128、64、40 像素和 64 像素未获得状态。灰态按 `grayscale(1) opacity(.55)` 合成。

| 文件 | 名称 | 稀有度 | 字节数 | 图形核对 |
| --- | --- | --- | ---: | --- |
| `first.webp` | 坐下了 | 铜 | 10952 | 左侧椅背与右侧桌角之间留有空隙。 |
| `ten.webp` | 十局 | 铜 | 10230 | 明暗交替的筹码层边在灰态下仍能分辨。 |
| `fifty.webp` | 半百 | 银 | 10316 | 斜靠盒盖，盒内露出棋子和点骰。 |
| `hundred.webp` | 百局 | 金 | 11004 | 横倒的皮盅前有两颗点骰。 |
| `firstwin.webp` | 首胜 | 铜 | 10444 | 两侧杯耳的镂空在 40px 下仍可见。 |
| `tenwins.webp` | 十胜 | 银 | 9498 | 三角旗与山峰上下相连，旗面轮廓完整。 |
| `runnerup.webp` | 差一点 | 银 | 9218 | 高台留空，银色五角星落在矮台上。 |
| `party.webp` | 凑桌 | 铜 | 11864 | 四把椅子围住圆桌，桌心有一盏小灯。 |
| `bigtable.webp` | 大桌 | 金 | 11880 | 长桌两侧各有四把椅子，桌面有四只茶杯。 |
| `longnight.webp` | 长夜 | 铜 | 9640 | 新月位于烛火上方，深蓝夜色止于圆内上半部。 |

## 生成提示词

每次使用下列共用段，并追加对应行的 `Rim` 和 `Subject`。生成时启用透明背景。

> Use case: illustration-story. One circular collectible board-game achievement medal, flat frontal, centered in a square transparent canvas. Circle takes 92% of width. Single simple continuous metal rim, 6% of diameter thick, with a few opaque hand-painted upper-left highlight strokes. Flat cream #FBF3E2 paper inside. Center subject fills 70% of diameter, harmonious ochre, chestnut, amber and muted teal gouache. Traditional hand-painted opaque gouache miniature, confident solid shapes, sparse deep brown edges and subtle dry-brush grain. Clear silhouettes at 40px. No shadows outside or cast shadows, bevelled 3D, gradients, ornaments, text, letters, numbers, logos, humans, hands, religious imagery, weapons or playing-card suits. Only the specified subject.

| 文件 | Rim | Subject |
| --- | --- | --- |
| `first.webp` | copper #B87333 | One rustic wooden chair seen in three-quarter side view, chair back on the LEFT, seat extending RIGHT toward a small visible corner of a table entering at the right, clear air between them. The chair is the hero. |
| `ten.webp` | copper #B87333 | One neat tall stack of approximately ten plain round game chips. Elliptical flat tops and thick short edges, alternating amber, ivory and dark walnut. No patterns or markings. |
| `fifty.webp` | cool silver #A8B0BA with white glints | One open board game box in deep muted teal with ochre inside, lid propped at an angle behind it. Inside the box two wooden pawns and one ivory pip die peep above the rim. Large simple unlettered shapes. |
| `hundred.webp` | warm gold #D4A017 with pale yellow glints | Worn chestnut leather dice cup lying on its side, dark oval opening facing lower right, a worn lighter spot, exactly two ivory dice with dark round pips have rolled out in front. |
| `firstwin.webp` | copper #B87333 | A small classic plain brass trophy with TWO large open loop handles symmetrically flanking a simple rounded cup, narrow stem and short foot. No stars, plaques or decorative symbols. |
| `tenwins.webp` | cool silver #A8B0BA with white glints | One bold windswept vermilion TRIANGULAR pennant on a slim pole on top of a compact solitary muted blue-green mountain peak. Simple angular rock shapes, no landscape background. |
| `runnerup.webp` | cool silver #A8B0BA with white glints | Exactly TWO connected podium steps, tall ochre step at LEFT is entirely EMPTY; much shorter muted teal step on RIGHT holds one large upright, slightly jaunty silver FIVE-pointed star. Make the silver star dark-edged and leave empty cream space above the tall step. No numerals. |
| `party.webp` | copper #B87333 | Directly overhead, a ROUND warm wooden table encircled by exactly four distinct chairs at north, east, south, west. Table center has a single tiny lit amber-shaded table lamp. Chairs visible as individual seats and curved backs; keep clear separation. |
| `bigtable.webp` | warm gold #D4A017 with pale yellow glints | Direct overhead view of a LONG HORIZONTAL RECTANGULAR banquet table, four individual wooden chairs above its long edge and four below, all EIGHT with distinct muted teal seats and ample separation. A few cream teacups on the table, no dishes or food. Long rectangular silhouette. |
| `longnight.webp` | copper #B87333 | One golden slim crescent moon floats ABOVE one lit ivory wax candle in a low chestnut holder. Inside the medal, a field of deep navy night occupies the UPPER HALF ONLY behind the moon; lower half remains cream and the candle flame is clear. No stars, no glow effects. |

## 红线自查

逐枚检查了画面及缩图。徽章内无文字、字母、数字或印章字，无人物、人脸、手、神像、宗教符号、武器、品牌、商标或扑克花色。骰面仅使用圆点，游戏盒与领奖台均无字样。名称和稀有度只出现在总览的图像下方。
