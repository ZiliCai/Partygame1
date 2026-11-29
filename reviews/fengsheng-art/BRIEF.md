# 任务：为本机自用复刻的《风声》生成美术素材（Astra）

## 背景
- 仓库 `/Users/czl/Desktop/线上桌游` 是一个手机 H5 好友桌游平台（仅本机自用，不上线）。已有游戏的美术是温暖的手绘动画风（参考 `apps/web/public/assets/valley/cover.jpg`、`apps/web/public/assets/talisman/cover.jpg`），玩家头像是一组小动物。
- 新接入的游戏是谍战推理卡牌游戏《风声》的复刻，规则见 `docs/fengsheng/RULES.md`。游戏里有三色情报（红、蓝、黑），传递方式有密电、直达、文本，9 种功能牌：截获、退回、识破、试探、破译、烧毁、真伪莫辨、锁定、调虎离山。
- 目前封面是临时的 SVG：`apps/web/public/assets/fengsheng/cover.svg`。

## 要求
- 用你的图像生成能力生成，风格统一：手绘、温暖但带一点夜色和悬疑感（台灯光、旧纸、火漆、电报），和平台其他封面放在一起不突兀。
- **不得**使用或模仿原作《风声》（游卡桌游）或同名电影的任何角色、卡面、logo、文字排版；不出现真实历史、政党、军队的旗帜、徽章、制服；不出现枪械、血腥。
- 画面里不要出现文字（中文英文都不要），文字由界面叠加。
- 不修改任何代码；只在 `apps/web/public/assets/fengsheng/` 下新建图片，在 `reviews/fengsheng-art/` 下写说明。原始大图放 `reviews/fengsheng-art/src/`。

## 交付
1. `cover.jpg`：4:3，约 1200×900，压缩到 250KB 以内。用于首页游戏卡片和房间邀请卡（邀请卡会把图放在右侧 72% 宽度、左侧渐隐，所以主体偏右）。建议：深夜办公室的桌面，台灯下几份盖着火漆的电报和三种颜色的卡片，可以有一两个穿风衣的小动物侧影（和平台头像的动物风格一致）。
2. `card-back.jpg`：2:3，320×480，压到 50KB 以内。扣着的情报牌背面：深棕旧纸、火漆印、细边框，小尺寸（宽 52px）也能认出。
3. 9 张功能插画 `func-intercept.png`、`func-return.png`、`func-counter.png`、`func-probe.png`、`func-decode.png`、`func-burn.png`、`func-chaos.png`、`func-lock.png`、`func-divert.png`：1:1，256×256，透明背景或纯色浅底，图形简洁、一眼能看出含义、缩小到 28px 仍可辨认（例如：截获=伸手抓住飞行中的信封；退回=信封带掉头箭头；识破=放大镜对着卡牌；试探=两只茶杯或伸出的手递牌；破译=放大镜下的密码纸；烧毁=燃烧的黑纸；真伪莫辨=洗乱的几张背面牌；锁定=挂锁锁住信封；调虎离山=小动物被引走的脚印/指路牌）。每张 40KB 以内。
4. `reviews/fengsheng-art/NOTES.md`：每张图的文件名、尺寸、大小、用到的提示词。
