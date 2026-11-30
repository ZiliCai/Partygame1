# 任务：《地产强手》地区徽记，南京 8 个、希腊 8 个（Astra，只出图，不写代码）

## 背景

地产强手的每张地图有 8 个片区（颜色组），比如南京的「秦淮」「钟山」。作者希望每个片区有一个**专属的小徽记**，玩家看一眼就知道这块地属于哪个片区。

徽记会出现在三个地方：
- 地块牌子的左上角，约 14–18px；
- 地图上的片区名旁边，约 20px；
- 点开地块的详情弹窗里，约 36px。

**先看已有素材，对齐画风**：
- `apps/web/public/assets/monopoly/nanjing/` 下的 `tile-*.webp`；
- `apps/web/public/assets/monopoly/house.webp`、`hotel.webp`；
- `reviews/monopoly-nanjing-art/overview.jpg`。

## 统一样式

- **外形**：圆形徽章。外圈是一道细细的**片区主色**描边，底色是奶油色（`#fbf3e2` 左右），中间画一个**简单的图形**。
- **画风**：手绘水粉，和地标小模型同一套；但图形要比地标更简化、更像图标，缩到 16px 也能认出轮廓。
- **主色**：中间图形以片区主色为主调（色值见下表），同一张地图的 8 个徽记之间颜色、形状都要拉开。
- **规格**：
  - 96×96，透明背景（圆形以外透明），单张 ≤ 8 KB；
  - 圆形占画面约 92%，四周留一点透明边。

## 南京（放 `apps/web/public/assets/monopoly/nanjing/`）

| 文件 | 片区 | 主色 | 中间图形 |
| --- | --- | --- | --- |
| `region-brown.webp` | 江北 | `#78350F` 赭褐 | 一座小山，山上两三棵松树（老山森林） |
| `region-sky.webp` | 下关 | `#0284C7` 江蓝 | 江面上一条扬帆的小船（长江码头） |
| `region-magenta.webp` | 河西 | `#BE185D` 玫红 | 一座拱桥的弧线和水面（滨江新城） |
| `region-orange.webp` | 城南 | `#EA580C` 橙 | 一座城门，有三个拱洞（中华门） |
| `region-red.webp` | 秦淮 | `#DC2626` 朱红 | 一只红灯笼挂在河边，下面是水波（秦淮灯影） |
| `region-yellow.webp` | 鼓楼 | `#CA8A04` 金黄 | 一面大鼓 |
| `region-green.webp` | 新街口 | `#15803D` 翠绿 | 三栋高低错落的楼（城市中心） |
| `region-blue.webp` | 钟山 | `#1D4ED8` 靛蓝 | 一座山的轮廓，前面一枝梅花（钟山梅花） |

## 希腊（新建目录 `apps/web/public/assets/monopoly/greece/`）

| 文件 | 片区 | 主色 | 中间图形 |
| --- | --- | --- | --- |
| `region-brown.webp` | 伊庇鲁斯 | `#78350F` | 山谷里一座单拱石桥 |
| `region-sky.webp` | 伯罗奔尼撒西 | `#0284C7` | 一圈橄榄枝花环 |
| `region-magenta.webp` | 阿尔戈利斯 | `#BE185D` | 半圆形的古剧场台阶 |
| `region-orange.webp` | 北方 | `#EA580C` | 几根高耸的岩石石柱（只画岩石，不画建筑） |
| `region-red.webp` | 克里特与罗德岛 | `#DC2626` | 一个古陶罐，只有几何花纹 |
| `region-yellow.webp` | 伊奥尼亚群岛 | `#CA8A04` | 白色悬崖环抱的一湾碧水 |
| `region-green.webp` | 基克拉泽斯 | `#15803D` | 一座白色风车 |
| `region-blue.webp` | 名胜 | `#1D4ED8` | 一根古典石柱，背后是落日 |

## 红线

- 无文字、数字、字母、印章字；
- 无人物、动物、神像；
- 无宗教符号，比如十字架、寺庙、教堂；
- 无武器；
- 无品牌。

## 交付

1. 16 个 WebP 文件。
2. 总览图 `reviews/monopoly-region-emblems/overview.jpg`：两张地图各一行，每个徽记依次展示 96px、36px、16px 三种尺寸，下面标片区名。
3. `reviews/monopoly-region-emblems/NOTES.md`：字节数、提示词、红线自查。

## 约束

- **只出图，不改任何代码文件。**
- **开发服务器是作者的，不要启动、停止或重启。**
- **不要执行 `pnpm install`，也不要用任何方式重新链接 `node_modules`。**
- 不覆盖或修改已有素材；不加依赖，不 commit、不 push。
