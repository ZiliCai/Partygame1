# 任务：给《方舟动物园》卡牌插画出一套高清版（Astra，只做图）

## 背景
- 用户私人、仅本机自用的派对桌游项目，游戏 `arknova`（复刻《方舟动物园》玩法，画面全部原创）。
- 现在卡牌插画只有 320×180。界面新加了「点卡牌放大查看」，大卡把插画放到约 460px 宽，在手机高清屏上明显发糊。需要一套高清版。
- 这个游戏的卡面插画里本来就有动物，**保持现有内容即可**（本次是重做高清，不改题材）。
- 只出图和说明，**不要改任何代码文件**。另一个 Astra 任务（`reviews/arknova-art-icons/`）可能同时在跑，别动它的文件（`ico-*`、`cat-*`、`track-*`）。

## 要做的（目录 `apps/web/public/assets/arknova/`）
下面 13 张现有插画，每张出一个高清版放到子目录 `lg/`，文件名不变：
`animal-predator` `animal-herbivore` `animal-bird` `animal-reptile` `animal-primate` `animal-bear` `animal-petting` `sponsor-science` `sponsor-building` `sponsor-keeper` `project-conservation` `scoring-card`（这 12 张是 320×180），以及 `research-institute`（192×192）。

1. **高清版** `lg/<名字>.webp`：
   - 16:9 的 12 张做成 **960×540**；`research-institute` 做成 **576×576**。
   - **构图、主体、配色、位置尽量和现有小图一致**（用现有小图当参考重画/精修到高清，不要换成另一幅画），细节清晰、边缘锐利，不要有放大造成的模糊和涂抹感。
   - WebP，每张 ≤ 90KB。
2. **用高清版重新导出小图**，覆盖原来的同名小图（尺寸、文件名不变：320×180 或 192×192，每张 ≤ 22KB），保证小卡面和放大后看到的是同一幅画。动手前先把原来的 13 张小图备份到 `/tmp/arknova-art-backup/`。

## 交付
- `reviews/arknova-art-hires/overview.jpg`：13 张高清版缩略拼图，再挑 3 张展示「新小图 vs 高清版局部 100% 裁切」。
- `reviews/arknova-art-hires/NOTES.md`：文件清单、尺寸、体积、和原图的差异说明。

## 约束
- 无文字、无数字、无水印。
- 不改代码，不启动或停止开发服务器（3001、5173 是用户的），不加 npm 依赖（临时工具放 `/tmp`），不部署不推送。
