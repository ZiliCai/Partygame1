# 任务：重画《双城对弈》「精工巧筑」发展印记图标（Astra，只做图）

## 背景

上一轮交付的 `apps/web/public/assets/duel/token-architecture.webp` 中间是圆规和直角尺交叉，这正好是广为人知的共济会标志，作者要求换掉。

## 要画的东西

- **只重画这一个文件**：`apps/web/public/assets/duel/token-architecture.webp`，覆盖原文件。
- 规格与上一轮完全一致：`128×128` 透明背景 WebP，≤ 14 KB。
- 外圈青铜徽章、砂岩橙底色都**和原图保持一致**，跟另外 7 枚印记成套（参考 `reviews/duel-art-v3/overview.jpg` 和同目录下其余 `token-*.webp`）。
- 中间图形换成**一座石拱门，正中的拱心石高亮**（暖金色描边或亮面），一眼看出「建筑 / 拱券结构」。不要圆规、直角尺、字母 G、眼睛等任何共济会或宗教符号。
- 缩到 28px 仍能和其他 7 枚分清。

## 交付

1. 覆盖 `token-architecture.webp`。
2. `reviews/duel-art-v3-fix/overview.jpg`：新图在奶油底（`#fffaf0`）上的 128 / 40 / 28px 三个尺寸，并和其余 7 枚并排。
3. `reviews/duel-art-v3-fix/NOTES.md`：尺寸、字节数、画了什么、提示词、红线自查。其余 17 个奇观与印记文件 SHA-256 不变。

## 约束

无文字、数字、符号、人物、动物；不改代码；不动开发服务器；不加依赖；不推送。
