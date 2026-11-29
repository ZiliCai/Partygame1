# 任务：为本机自用复刻的《超级幸运盒子》生成美术素材（Astra）

## 背景
- 仓库 `/Users/czl/Desktop/线上桌游` 是手机 H5 好友桌游平台（仅本机自用，不上线）。已有封面风格参考 `apps/web/public/assets/valley/cover.jpg`、`apps/web/public/assets/talisman/cover.jpg`、`apps/web/public/assets/fengsheng/cover.jpg`。
- 新游戏是 *Super Mega Lucky Box* 的复刻，规则见 `docs/luckybox/RULES.md`：每回合翻一个数字（1–9），所有人在自己的 3×3 数字格"幸运盒子"上划掉它；凑满一行/一列拿奖励：星星、月亮、闪电（1 或 2 个）、数字、问号。
- 气质：明快、幸运、有点复古游艺场 / 礼品盒 / 彩票刮刮乐的欢乐感。暖色为主（橙、金、奶油），点缀天蓝、樱桃红。

## 要求
- 用你的图像生成能力生成，风格统一：手绘、温暖、干净。
- **不得**使用或模仿原作（Gamewright / Phil Walker-Harding）任何卡面、角色、logo、包装盒设计；画面里不要出现文字或数字（数字由界面叠加）。
- 不要出现动物角色；如有人物，用原创的真人卡通形象，且不像任何真实人物。
- 不修改任何代码；只在 `apps/web/public/assets/luckybox/` 下新建图片，在 `reviews/luckybox-art/` 下写说明。原始大图放 `reviews/luckybox-art/src/`。

## 交付
1. `cover.jpg`：4:3，1200×900，250KB 以内。首页游戏卡片和房间邀请卡（邀请卡把图放右侧 72% 宽、左侧渐隐，主体偏右）。建议：桌上一个敞开的复古礼品盒，里面整齐排着几张 3×3 格子卡（格子里不要写数字，可以是空格或打了勾的格子），盒子周围飞出星星、月亮、闪电、金色彩带，可以有一只手拿着记号笔在划格子。
2. 5 个奖励图标 `icon-star.png`、`icon-moon.png`、`icon-bolt.png`、`icon-wild.png`（问号气泡/问号徽章，问号本身是符号不算文字，允许）、`icon-tag.png`（"数字奖励"的空白小圆牌，界面会在上面叠数字）：1:1，256×256，**透明背景**，粗描边、扁平高饱和配色，缩到 18px 仍能一眼区分（星=金黄、月=靛蓝/紫、闪电=亮橙黄、问号=樱桃红、圆牌=奶油底深棕边）。每张 30KB 以内。
3. `paper.jpg`：可平铺的奶油色卡纸纹理，512×512，60KB 以内，作为盒子卡底纹（非常淡，不要抢数字）。
4. `reviews/luckybox-art/NOTES.md`：每张图的文件名、尺寸、大小、提示词。

完成后自查：用 `sips -g pixelWidth -g pixelHeight` 和 `ls -l` 确认尺寸与大小，透明图确认有 alpha。
