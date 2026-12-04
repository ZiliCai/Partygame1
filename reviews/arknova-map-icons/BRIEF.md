# 任务：自然方舟地图「零文字」所需的格子图标（Astra，只做图）

## 背景
- 熟人线上桌游站 partygame 的《自然方舟》（gameType `arknova`，方舟动物园类玩法，**画面全部原创**，不要模仿任何市售版本）。
- 作者要求：玩家园区的六角地图上**一个字、一个数字都不显示**。地块上原来写的「2金」「+1」「机灵」「需建造 II」「瞭望塔」「科研所」等，全部改成图形，文字介绍只放进点开后的详情。
- 你只产出图片和说明，**不要改任何代码文件**。Claude 同时在改代码，会直接按下面的文件名引用。

## 先看已有素材，对齐画风
- `reviews/growth-art-common.md`：公共要求（画风、红线、约束），全部适用。
- `reviews/arknova-art-icons/overview.jpg`、`reviews/arknova-map-animals/overview.jpg`：本次的基准画风。
  - **物件图标**（A 组）照 `ico-money.webp`、`ico-card.webp`、`ico-xtoken.webp`：透明底、单个物件、暖色水粉、粗轮廓、2–3 层明暗、左上光、极淡投影。
  - **圆徽章**（B 组）照 `cat-*.webp`、`ico-water.webp`、`bld-*.webp`：实心彩色圆底 + 居中奶油白（约 `#FFF7E6`）粗剪影 + 外圈稍深同色描边。
- `apps/web/public/assets/arknova/hex-*.webp`：地图六角格底图，这些图标会叠在格子中间，**缩到 20–26px 显示**，最重要的验收标准是小尺寸一眼能认、彼此不混淆。

## 要画的东西（全部放 `apps/web/public/assets/arknova/`）

### A. 地块奖励物件图标（6 张）
- 128×128，透明背景，物体居中，四周约 8px 边距，WebP，每张 ≤ 12KB。
1. `bonus-money2.webp` 2 金：**两枚**金币并排、轻微叠压（和 `ico-money.webp` 同一种金币）。
2. `bonus-money5.webp` 5 金：一摞**明显更高**的金币（侧面看得出 5 层左右），旁边斜靠一枚。
3. `bonus-money10.webp` 10 金：一个鼓鼓的麻布钱袋，袋口溢出几枚金币。三张必须一眼看出「少 / 中 / 多」。
4. `bonus-clever.webp` 机灵（把 1 张行动牌挪到最前面）：一张竖着的绿色卡牌，上方一道粗的金色弧形箭头从右向左越过它，表示「插到最前」。
5. `bonus-multiplier.webp` 倍增标记：一枚橙色圆形厚纸板指示物，正面是**两颗并排、一模一样的金色小星**（表示翻倍；不要画 × 号、数字或字母）。
6. `bonus-sponsor.webp` 付费打出赞助商：一张蓝色卡背的卡牌，右下角压着一枚金币。不要画手。

### B. 圆徽章（8 张）
- 128×128，透明背景，WebP，每张 ≤ 10KB，做法和 `cat-*.webp` 完全一致。圆底颜色严格用下面的色值：
7. `map-build2.webp` 需要「建造 II」才能盖：圆底 `#B7791F`，两层错缝砖墙，墙顶上方一个粗的向上箭头。
8. `sp-tower.webp` 瞭望塔：圆底 `#6B4F2A`，一座四脚木制瞭望塔，顶上一个小尖顶棚。
9. `sp-outdoor.webp` 户外区：圆底 `#4F8A3A`，一棵圆冠大树 + 树下一段低矮栅栏。
10. `sp-restaurant.webp` 公园餐厅：圆底 `#B8562E`，一张小圆桌，上面撑一把遮阳伞，桌边两把椅子。
11. `sp-harbor.webp` 商业港：圆底 `#2F6E8F`，一艘小货船侧影（船上两三个方箱）浮在一道波浪上。
12. `sp-institute.webp` 科研所：圆底 `#0E7490`，一座带圆顶的小楼，楼前一个锥形烧瓶。
13. `sp-starhill.webp` 星光山丘：圆底 `#7A4FB0`，一座圆润的小山丘，山顶一颗大五角星，星后两道斜向光束。**不要任何字母**（尤其不要 H）。
14. `sp-icecream.webp` 冰淇淋亭：圆底 `#D9608A`，一支双球冰淇淋甜筒。
- 这 8 张和已有的 `cat-*`、`bld-*`、`ico-water`、`ico-rock` 之间剪影要一眼能区分（尤其 `sp-tower` vs `bld-pavilion`、`sp-outdoor` vs `bld-enclosure`、`sp-harbor` vs `ico-water`）。

## 交付
- 总览 `reviews/arknova-map-icons/overview.jpg`（浅奶油底 `#FBFAF4`）：14 张原尺寸；再把 14 张缩到 **20px 和 26px** 各一行；再放一组「图标叠在 `hex-plain.webp` / `hex-rock.webp` / `hex-water.webp` / `hex-build2.webp` 六角格中间」的效果（六角格宽约 60px，图标直径约 24px，A 组放在直径 30px 的奶油白圆底 `#FFFDF5` 上）。
- 说明 `reviews/arknova-map-icons/NOTES.md`：文件清单、像素尺寸、字节数、每张画了什么、提示词、红线自查。

## 约束
- 只出图，**不改任何代码文件**（`.ts`、`.tsx`、`.css`、`.json` 等一律不动）。
- 开发服务器（3001、5173）是作者的，不要启动、停止或重启。
- 不要执行 `pnpm install`，不要往项目里加依赖；临时工具放 `/tmp` 或你自己的临时目录。
- 只在 `apps/web/public/assets/arknova/`（上面 14 个新文件名）和 `reviews/arknova-map-icons/` 里新建文件；**不覆盖或修改任何已有素材**。
- 不 commit、不 push、不切分支、不部署。
- 红线见 `reviews/growth-art-common.md`：无文字、数字、字母、水印、人物、手、宗教符号、武器、品牌。
