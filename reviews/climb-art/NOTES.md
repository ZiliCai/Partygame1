# 斗地主与掼蛋牌桌美术

[总览](overview.jpg)上排从左到右是干瞪眼、斗地主、掼蛋的手机竖桌。下排是斗地主与掼蛋的封面。五幅图均按原比例完整展示。

## 成品规格

游戏素材的路径以 `apps/web/public/assets/` 为起点。字节数取自最终交付文件，按 1 KB = 1,000 字节核验上限。

| 文件 | 像素 | 字节数 | 上限 |
| --- | --- | ---: | ---: |
| `doudizhu/cover.jpg` | 960 × 640 | 132,826 | 160 KB |
| `doudizhu/table-desktop.webp` | 1600 × 960 | 150,272 | 220 KB |
| `doudizhu/table-mobile.webp` | 900 × 1200 | 114,060 | 200 KB |
| `guandan/cover.jpg` | 960 × 640 | 133,119 | 160 KB |
| `guandan/table-desktop.webp` | 1600 × 960 | 174,244 | 220 KB |
| `guandan/table-mobile.webp` | 900 × 1200 | 128,284 | 200 KB |
| `reviews/climb-art/overview.jpg` | 1176 × 920 | 158,971 | — |

## 桌沿与毛呢实测

在解码后的 WebP 上沿水平、垂直中轴测量。两款新桌按相同坐标叠合，用地板进入深浅两色扶手时的色差定位木环外缘。桌底投影计入留白。左右比例按画布宽度，上下比例按高度。木边倒角有约 2 px 的判读误差。

| 画幅（两款共用） | 左 | 右 | 上 | 下 |
| --- | ---: | ---: | ---: | ---: |
| 电脑横桌 | 174 px · 10.9% | 174 px · 10.9% | 124 px · 12.9% | 124 px · 12.9% |
| 手机竖桌 | 125 px · 13.9% | 127 px · 14.1% | 118 px · 9.8% | 119 px · 9.9% |

在上下中轴从木环外缘量到内侧金线，横桌扶手约 53–54 px，竖桌约 47–49 px。与干瞪眼基准的四边留白相比，新桌相差最多约 2 px。

在中心 21 × 21 px 取各色通道中位数。斗地主横桌为 `#7A2423`，竖桌为 `#7A2424`。掼蛋横桌为 `#4A2E63`，竖桌为 `#492F63`。桌边毛呢向暗枣红和暗茄紫过渡，中央保留细微绒面纹理。

## 生成提示词

六幅原画均使用内置 ImageGen。封面取干瞪眼封面作画风参考，牌桌逐幅使用干瞪眼对应画幅作构图参考。导出牌桌时按基准图的毛呢范围校色。

### 斗地主 · 封面

> Repaint reference card game cover as a new Dou Dizhu still life in the same traditional opaque hand-painted gouache on textured paper style as the reference, warm upper-left lamplight and visible dry-brushed felt. 3:2 horizontal full bleed editorial illustration, close oblique overhead composition with main objects grouped just right of center, quiet left quarter for the interface. Deep wine-red felt on a dark reddish black-walnut table. Precisely THREE separate face-down reserve cards in one horizontal row midground, beside a separate fan of face-down cards in the foreground. Printed backs have a rich oxblood and muted antique-gold repeating wave motif. A single little red paneled Chinese guapi skullcap with black band and tiny finial resting in the far upper right, a few peanuts and striped sunflower seeds nearby. Festive neighborhood New Year card game. All cards back-up. No writing of any kind, no pips in corners, digits, letters, titles, logos, watermark, humans, hands, faces, chips, dice, money, religious signs, weapons, neon or self-glow. No photorealism, no 3D.

### 斗地主 · 电脑横桌

> Precise palette edit of supplied desktop image. Keep the exact composition, all geometry, outer silhouette, felt boundary, rounded rail width, thickness, floor and its grain, shadow, single muted warm gold inlay, quiet fine wool texture and soft upper-left light of the reference. Only recolor the cherrywood rail to dark black walnut with a touch of red brown and recolor all the blue felt to deep wine red, center #7A2424, edge #4A1414. Same traditional hand-painted gouache brushwork, full bleed. Symmetrical exact orthographic overhead. 5:3 landscape, rail outer margins 11% left/right and 13% top/bottom. Bare table and bare wooden floor, no objects, marks, pattern on felt, text, cards, chips, circles, seats or people. Do not zoom or reframe.

### 斗地主 · 手机竖桌

> Precise palette edit of supplied mobile image. Keep the exact composition, all geometry, outer silhouette, felt boundary, rounded rail width, thickness, floor and its grain, shadow, single muted warm gold inlay, quiet fine wool texture and soft upper-left light of the reference. Only recolor the cherrywood rail to dark black walnut with a touch of red brown and recolor all the blue felt to deep wine red, center #7A2424, edge #4A1414. Same traditional hand-painted gouache brushwork, full bleed. Symmetrical exact orthographic overhead. 3:4 portrait, rail outer margins 14% left/right and 10% top/bottom. Bare table and bare wooden floor, no objects, marks, pattern on felt, text, cards, chips, circles, seats or people. Do not zoom or reframe.

### 掼蛋 · 封面

> Repaint reference card game cover as a new Guan Dan still life in the same traditional opaque hand-painted gouache on textured paper style as the reference, warm upper-left lamplight and visible dry-brushed felt. 3:2 horizontal full bleed editorial illustration, close oblique overhead composition with main objects grouped just right of center, quiet left quarter for the interface. Deep aubergine felt, warm light teak rim. TWO substantial, tall separate stacks of playing cards side by side, showing many layered ivory paper edges. One stack shows a violet-and-gold patterned card back; the other has a single ivory face-up card on top bearing ONLY ONE large simple painted red heart centrally, all four corners entirely blank. Two small unmarked glazed ceramic Chinese tea cups opposite each other across the decks, one to each side. Quiet evening partnership game. No writing of any kind, no pips in corners, digits, letters, titles, logos, watermark, humans, hands, faces, chips, dice, money, religious signs, weapons, neon or self-glow. No photorealism, no 3D.

### 掼蛋 · 电脑横桌

> Precise palette edit of supplied desktop image. Keep the exact composition, all geometry, outer silhouette, felt boundary, rounded rail width, thickness, floor and its grain, shadow, single muted warm gold inlay, quiet fine wool texture and soft upper-left light of the reference. Only recolor the cherrywood rail to light warm natural honey teak wood and recolor all the blue felt to deep aubergine purple, center #4A2E63, edge #2A1A3B. Same traditional hand-painted gouache brushwork, full bleed. Symmetrical exact orthographic overhead. 5:3 landscape, rail outer margins 11% left/right and 13% top/bottom. Bare table and bare wooden floor, no objects, marks, pattern on felt, text, cards, chips, circles, seats or people. Do not zoom or reframe.

### 掼蛋 · 手机竖桌

> Precise palette edit of supplied mobile image. Keep the exact composition, all geometry, outer silhouette, felt boundary, rounded rail width, thickness, floor and its grain, shadow, single muted warm gold inlay, quiet fine wool texture and soft upper-left light of the reference. Only recolor the cherrywood rail to light warm natural honey teak wood and recolor all the blue felt to deep aubergine purple, center #4A2E63, edge #2A1A3B. Same traditional hand-painted gouache brushwork, full bleed. Symmetrical exact orthographic overhead. 3:4 portrait, rail outer margins 14% left/right and 10% top/bottom. Bare table and bare wooden floor, no objects, marks, pattern on felt, text, cards, chips, circles, seats or people. Do not zoom or reframe.

## 红线自查

- 四张桌底均为正俯视。桌面、木环与地板上均无牌、杯、筹码、座位标记或其他物件，毛呢内缘只有一圈哑金细线。
- 斗地主的三张底牌倒扣成排，前方另有一扇牌背。红瓜皮帽、花生与瓜子集中在右上角。整张图没有露出的牌面。
- 掼蛋的两摞牌与两侧茶杯清晰可辨。唯一的明牌只绘一枚居中的大红桃，四角留空。
- 已目检六张游戏素材。均无文字、数字、字母、人物、手脸、钱币、品牌、水印、武器、宗教图案或霓虹效果。

