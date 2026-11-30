# 《地产强手》南京地图美术试做

[素材总览](overview.jpg) · [宽屏局内截图](desktop.png) · [手机局内截图](mobile.png)

南京 46 格共使用 44 张 WebP。默认视图里，地标和价格同格显示，鼠标停留可以查看地名，点格可在详情卡查看完整地名、售价和租金。1280 × 800 的四人开局能在首屏看到整个棋盘，最小格子为 60.5 × 60.5 CSS 像素。

## 大厅与棋盘

大厅使用一排地图按钮。选中南京时，左侧显示竖排题字，右侧缩略图从实际路线绘制。希腊、经典环线在同一位置显示宋体名称。三段城市介绍分别为 85、91、86 个汉字（不含标点），按 15px 宋体排版。房规摘要跟随当前地图、对局模式、回合数和资金档位更新，展开可查选路、游览、盖房和胜负规则。

底图沿 11 列 × 10 行网格铺开。过桥支路横跨北面江水，钟山支路沿东侧山体行进，城南一排格子压在城墙与秦淮水道之间。地标与功能图标立在带底沿的浅色石牌上，按行决定前后顺序。路面有石板接缝，岔口保留方向箭头。地契组色在牌角，业主色沿牌内缘，屋数、酒店和价格在牌底。棋子脚下有接触阴影，当前棋子另有光圈。同格的棋子使用独立位置，移动事件每 120ms 走一格；开启减少动态效果时直接显示落点。

## 题字核对

将交付的 360 × 600 题字放大，与系统楷体的“南京”并排逐笔核对。“南”九画，上十、外框竖与横折钩俱全，框内点、撇、两横和中竖清楚。“京”八画，顶点与横、中间三画的口、下部竖钩、撇和点均齐。粗笔的相接处能辨出各笔走向。成品只有这两个字，四角透明，没有印章或落款。

## 浏览器验收

在本机 Chrome 的独立测试标签页中，使用正式 React 组件、正式 CSS 和引擎投影视图加载本地测试页面。截图为四人开局的组件视图，外层预留房间工具栏位置。压力检查将四枚棋子放到同一块有四栋屋的地产，另一块放置酒店。每种视口分别按 1×、1.5×、2.25×、3.2× 检查全部 46 格。

| CSS 视口 | 默认最小格边 | 默认棋盘底缘距页面顶部 | 首次显示地名的测试倍率 | 格子溢出 |
| --- | ---: | ---: | ---: | ---: |
| 1280 × 800 | 60.5px | 792.0px | 1.5× | 0 / 184 |
| 375 × 812 | 30.7px | 665.9px | 3.2× | 0 / 184 |
| 320 × 700 | 26.0px | 663.4px | 3.2× | 0 / 184 |

总计 552 次格子测量。下列判定在每种视口、每一档缩放后执行。另用 DOM Range 将可见地名、价格及建筑标记的文字边界与所属格的边界比较，越界 0 次。三个视口在最高倍率均显示全部 46 个地名。所有格子图片完成解码，大厅三图切换及局内页面均无横向滚动。

```js
const tiles = [...document.querySelectorAll('.mono-tile')];
const overflow = tiles.filter(tile =>
  tile.scrollHeight > tile.clientHeight || tile.scrollWidth > tile.clientWidth
);
```

希腊在 1280 × 800 逐格检查 48 格，经典环线和旧版快局在 375 × 812 分别检查 40 格和 28 格，均为 0 格溢出。旧画法仅收紧类型图标行和同格棋子的排布。规则引擎、路网和数值沿用原实现。

另在 375 × 812 的可交互页面点选总统府查看详情，从南京眼掷骰后点亮两个合法落点，再直接点棋盘上的新街口。两次分支操作分别成功打开交易报价表单和全桌拍卖面板。

## 测试与构建

| 检查 | 结果 |
| --- | --- |
| shared 全量 Vitest | 18 个文件，368 项通过 |
| server 全量 Vitest | 2 个文件，102 项通过，包含南京联机对局至结算 |
| `pnpm typecheck` | shared、server、web 均通过 |
| `pnpm --filter @partygame/shared build` | 通过 |
| `node reviews/monopoly-themed-maps/render-smoke.mjs` | 南京、希腊、经典环线、旧版快局均通过。缩略图断言对应单图展示，路网按有向边计数，覆盖选路与拍卖界面 |
| 当前工作区 `pnpm --filter @partygame/web build` | 受《富饶之城》的并行改动阻塞。`apps/web/src/components/citadels/citadels.css` 第 707 行的 `@container (max-width: 759px)` 缺少闭合花括号 |
| 隔离副本的 web 生产构建 | 通过。保留南京改动及工作区其余源码，仅在副本中使用 HEAD 版 `citadels.css` |

复测期间 pnpm 重新链接了项目依赖。按原锁文件离线恢复 255 个包，全部来自本机缓存，下载 0 个。依赖清单和锁文件均保持原版本。

## 素材清单

素材位于 [nanjing 目录](../../apps/web/public/assets/monopoly/nanjing/)。总览将每个 192px 地标与对应的 40px 缩略图并排展示。棋子阴影采用 CSS，随棋子尺寸缩放。表中为交付文件的实际字节数。

| 文件 | 像素 | 字节 | 内容 |
| --- | ---: | ---: | --- |
| `title-nanjing.webp` | 360 × 600 | 43,322 | 竖排书法“南京” |
| `map-base.webp` | 1595 × 1450 | 298,252 | 江面、湖心洲、东侧山岭、南部水道与城墙 |
| `tile-1.webp` | 192 × 192 | 14,414 | 江南贡院街区，贡院楼阁与石阶 |
| `tile-2.webp` | 192 × 192 | 16,514 | 乌衣巷，白墙黛瓦的窄巷 |
| `tile-3.webp` | 192 × 192 | 13,980 | 夫子庙街市，红柱飞檐牌坊 |
| `tile-4.webp` | 192 × 192 | 10,942 | 雨花台，纪念碑、石阶与松柏 |
| `tile-5.webp` | 192 × 192 | 15,446 | 愚园，园池与临水亭 |
| `tile-6.webp` | 192 × 192 | 13,872 | 老门东，门坊与老街铺面 |
| `tile-7.webp` | 192 × 192 | 11,206 | 中华门，三孔城门与城垛 |
| `tile-8.webp` | 192 × 192 | 8,816 | 南京南站，现代车站大厅 |
| `tile-9.webp` | 192 × 192 | 15,634 | 青奥公园，滨江公园与双塔 |
| `tile-10.webp` | 192 × 192 | 14,052 | 奥体中心，红拱与椭圆形体育场 |
| `tile-11.webp` | 192 × 192 | 17,196 | 南京眼，双塔斜拉步行桥 |
| `tile-14.webp` | 192 × 192 | 17,384 | 阅江楼，多层飞檐楼阁 |
| `tile-15.webp` | 192 × 192 | 14,074 | 挹江门，三孔砖城门 |
| `tile-16.webp` | 192 × 192 | 15,136 | 静海寺前街，黄墙寺院前街 |
| `tile-18.webp` | 192 × 192 | 16,884 | 颐和路，梧桐与民国小楼 |
| `tile-19.webp` | 192 × 192 | 16,744 | 鼓楼，红台拱门上的鼓楼 |
| `tile-20.webp` | 192 × 192 | 17,382 | 北极阁，山岗上的观象台 |
| `tile-21.webp` | 192 × 192 | 13,976 | 南京站，弧顶车站与列车 |
| `tile-23.webp` | 192 × 192 | 17,624 | 玄武湖游船，带篷的木游船 |
| `tile-27.webp` | 192 × 192 | 13,100 | 禄口机场，航站楼、塔台与客机 |
| `tile-31.webp` | 192 × 192 | 15,734 | 新街口，市中心高楼群 |
| `tile-32.webp` | 192 × 192 | 15,768 | 大行宫，广场与近代建筑 |
| `tile-33.webp` | 192 × 192 | 13,954 | 总统府，浅色三开间门楼 |
| `tile-34.webp` | 192 × 192 | 15,372 | 长江大桥，钢桁梁与桥头堡 |
| `tile-37.webp` | 192 × 192 | 14,776 | 老山森林公园，密林与山间小径 |
| `tile-38.webp` | 192 × 192 | 15,268 | 珍珠泉，山石间的泉池 |
| `tile-40.webp` | 192 × 192 | 14,802 | 美龄宫，绿瓦黄墙别墅 |
| `tile-41.webp` | 192 × 192 | 16,794 | 梅花山，盛开的梅林 |
| `tile-42.webp` | 192 × 192 | 13,936 | 中山陵，长石阶与蓝瓦陵门 |
| `tile-43.webp` | 192 × 192 | 14,294 | 明孝陵，厚墙台基与红色明楼 |
| `tile-44.webp` | 192 × 192 | 15,622 | 紫金山索道，山间索道与吊厢 |
| `kind-chance.webp` | 192 × 192 | 9,826 | 机会信封 |
| `kind-fate.webp` | 192 × 192 | 10,606 | 命运月笺 |
| `kind-free.webp` | 192 × 192 | 16,288 | 湖畔柳荫 |
| `kind-go.webp` | 192 × 192 | 14,034 | 银行 |
| `kind-gotojail.webp` | 192 × 192 | 10,140 | 违章停车 |
| `kind-jail.webp` | 192 × 192 | 14,064 | 城墙管理处 |
| `kind-tax.webp` | 192 × 192 | 10,336 | 税款 |
| `pawn-0.webp` | 128 × 160 | 5,410 | 朱红漆面木棋子 |
| `pawn-1.webp` | 128 × 160 | 5,534 | 湛蓝漆面木棋子 |
| `pawn-2.webp` | 128 × 160 | 5,570 | 翠绿漆面木棋子 |
| `pawn-3.webp` | 128 × 160 | 5,468 | 琥珀漆面木棋子 |

44 张图片合计 909,546 字节。

## 验证边界

手机截图和触控布局取自桌面 Chrome 的竖屏视口。缩放按钮与复原已实测，实体手机的双指手感和减少动态效果设置下的逐步录屏尚未实机验收。地图与微缩建筑按桌游格位和小尺寸辨识度作了取舍，适合结合 40px 总览核对地标特征。

<details>
<summary>美术生成提示词</summary>

使用内置 ImageGen 生成底图、竖排题字、五张地标与图标图集、四枚棋子的图集。交付前拆图、清理纸底、留透明边距，并按逐文件上限压缩为 WebP。

**题字**

One vertical Chinese title, exactly two legible characters 南京 (top 南, bottom 京). Distinct and correctly formed authentic regular-script brush calligraphy, energetic restrained dry brush edges, deep warm pine ink. Both characters large and centered, almost full height. Correct character strokes, no seal, no signature, no splatters, no ornaments. Pure transparent background. Vertical aspect ratio 3:5.

**底图**

Warm artisan illustrated Nanjing travel boardgame, gouache and colored pencil, cream limestone, subdued teal tiled roofs, persimmon wood, sage foliage, delicate sepia contours, warm northwest lighting. Absolutely no lettering, glyphs, signage, numbers, logos, people, animals or decorative creatures on roofs. Full bleed unlabelled pictorial atlas of Nanjing, nearly square aspect 11:10. Overhead gently oblique watercolor on warm ivory drawing paper. Broad pale jade Yangtze sweeping across northern 15% of canvas from left at y=16% to top right; lush Jiangbei shore above. Main old city Ming crenellated grey walls loop roughly from (5%,25%) east to (77%,25%) south to (77%,94%) west to (5%,94%) and back. A gentle islanded Xuanwu Lake in upper middle-right, purple-green Zhongshan hills on rightmost fifth, south below city a distinct sinuous Qinhuai canal at y=82% with whitewashed tiny riverside houses, ochre and ink streets, tiny gardens in middle. Light muted palette, a quiet richly painted landscape behind game pieces, small building clusters interspersed with open unpainted areas, enough contrast for terrain to be legible. No borders, roads for boardgame, grid or panels.

**地标一**

Warm artisan illustrated Nanjing travel boardgame, gouache and colored pencil, cream limestone, subdued teal tiled roofs, persimmon wood, sage foliage, delicate sepia contours, warm northwest lighting. Absolutely no lettering, glyphs, signage, numbers, logos, people, animals or decorative creatures on roofs. Production game sprite atlas. Precisely 4 equal columns by 2 equal rows, landscape 2:1 image. Each of the eight cells contains ONE separate centered isometric miniature at identical consistent scale, no frame or label, generous transparent gutter on all sides, compact silhouetted subject filling 70% of each square. Fully transparent background, tiny contact shadow. Ordered left to right by row: 1 Jiangnan examination hall tower, 2 narrow Wuyi Lane white-wall grey-roof alley, 3 Confucius temple district red paifang with layered upturned roofs, 4 solemn Yuhuatai straight tapering granite memorial obelisk with steps and cypresses (no statues); second row 5 Yuyuan garden pavilion beside pond, 6 Laomendong timber shop houses and traditional archway, 7 Zhonghua Gate chunky grey crenellated brick gatehouse with three portals, 8 modern Nanjing South railway station broad horizontal silver layered cantilever roof and glass facade.

**地标二**

Warm artisan illustrated Nanjing travel boardgame, gouache and colored pencil, cream limestone, subdued teal tiled roofs, persimmon wood, sage foliage, delicate sepia contours, warm northwest lighting. Absolutely no lettering, glyphs, signage, numbers, logos, people, animals or decorative creatures on roofs. Production game sprite atlas. Precisely 4 equal columns by 2 equal rows, landscape 2:1 image. Each of the eight cells contains ONE separate centered isometric miniature at identical consistent scale, no frame or label, generous transparent gutter on all sides, compact silhouetted subject filling 70% of each square. Fully transparent background, tiny contact shadow. Ordered left to right by row: 1 Youth Olympic Park riverfront lawns with two angular sail-shaped modern towers, 2 Nanjing Olympic stadium oval bowl with red arch, 3 Nanjing Eye pedestrian bridge with twin elliptical cable-stayed pylons, 4 Yuejiang Tower tall crimson pavilion with gold layered eaves; second row 5 Yijiang Gate masonry triple arches with low grey ramparts, 6 Jinghai Temple traditional ochre hall with dark upturned roof, 7 Yihe Road yellow republican villa and plane tree, 8 Nanjing Drum Tower red masonry platform with arched portal topped by a Chinese bell pavilion.

**地标三**

Warm artisan illustrated Nanjing travel boardgame, gouache and colored pencil, cream limestone, subdued teal tiled roofs, persimmon wood, sage foliage, delicate sepia contours, warm northwest lighting. Absolutely no lettering, glyphs, signage, numbers, logos, people, animals or decorative creatures on roofs. Production game sprite atlas. Precisely 4 equal columns by 2 equal rows, landscape 2:1 image. Each of the eight cells contains ONE separate centered isometric miniature at identical consistent scale, no frame or label, generous transparent gutter on all sides, compact silhouetted subject filling 70% of each square. Fully transparent background, tiny contact shadow. Ordered left to right by row: 1 Beijige small historic cream meteorological observatory on a hill, 2 Nanjing Railway Station modern white curved glass facade fronted by train, 3 Xuanwu Lake single empty wooden pleasure boat with canopy, 4 Lukou Airport terminal with an unmarked passenger plane; second row 5 Xinjiekou downtown high-rise cluster, 6 Daxinggong city plaza with low republican buildings, 7 Presidential Palace gate iconic cream western-style three-arched portal and balustrade, 8 Yangtze double-deck steel truss bridge with tall monumental angular bridgehead pylons and small red flags.

**地标四**

Warm artisan illustrated Nanjing travel boardgame, gouache and colored pencil, cream limestone, subdued teal tiled roofs, persimmon wood, sage foliage, delicate sepia contours, warm northwest lighting. Absolutely no lettering, glyphs, signage, numbers, logos, people, animals or decorative creatures on roofs. Production game sprite atlas. Precisely 4 equal columns by 2 equal rows, landscape 2:1 image. Each of the eight cells contains ONE separate centered isometric miniature at identical consistent scale, no frame or label, generous transparent gutter on all sides, compact silhouetted subject filling 70% of each square. Fully transparent background, tiny contact shadow. Ordered left to right by row: 1 Laoshan green forested hill with winding trail, 2 Pearl Spring clear turquoise pool bubbling up between pale rocks, 3 Meiling Palace two-story yellow villa with green glazed Chinese roof, 4 Plum Blossom Hill with pink blossoming trees; second row 5 Sun Yat-sen Mausoleum solemn broad long staircase leading up to memorial gate with blue glazed roof, 6 Ming Xiaoling solemn red fortified square Ming tower on a stone base, 7 Zijin Mountain cableway with covered gondola hanging from steel cable and fir tree, 8 Xuanwu lakeside willow on a grassy bank with a wooden bench.

**功能格**

Warm artisan illustrated Nanjing travel boardgame, gouache and colored pencil, cream limestone, subdued teal tiled roofs, persimmon wood, sage foliage, delicate sepia contours, warm northwest lighting. Absolutely no lettering, glyphs, signage, numbers, logos, people, animals or decorative creatures on roofs. Production game sprite atlas. Precisely 4 equal columns by 2 equal rows, landscape 2:1 image. Each of the eight cells contains ONE separate centered isometric miniature at identical consistent scale, no frame or label, generous transparent gutter on all sides, compact silhouetted subject filling 70% of each square. Fully transparent background, tiny contact shadow. Ordered left to right by row: 1 bank building limestone columns and teal roof, 2 opportunity card icon a sealed cream envelope with large gold star, 3 fate card icon purple folded letter with crescent moon, 4 tax icon a stack of copper coins and blank receipt; second row 5 grey city wall administration office with shuttered guardroom, 6 parking violation icon traffic cone beside a wood barrier, 7 simple empty green bench and willow tree, 8 tiny empty wooden boat.

**棋子**

Warm artisan illustrated Nanjing travel boardgame, gouache and colored pencil, cream limestone, subdued teal tiled roofs, persimmon wood, sage foliage, delicate sepia contours, warm northwest lighting. Absolutely no lettering, glyphs, signage, numbers, logos, people, animals or decorative creatures on roofs. A clean sprite sheet, four identical classic turned-wood board game pawns in one horizontal row, four equal cells, generous equal transparent margins, exact same silhouette and scale. Rounded ball head, slender waist, flared turned base with elliptical foot, smooth lacquer with bright highlights on upper left. no faces. Left to right vermilion red (#dc2626), cobalt blue (#2563eb), emerald green (#059669), honey amber (#d97706). All isolated on fully transparent background.

</details>
