# 部署说明

推荐做法：香港服务器 + 邀请码。内地服务器需要 ICP 备案，备案信息要如实填写网站功能；游戏类内容是否能备案、要哪些证件，先问当地通信管理局和云厂商。

## 1. 准备

- 服务器：2 核 4G（2 核 2G 能跑，但在上面构建时内存偏紧），系统镜像选 Ubuntu + Docker。
- 域名：加一条 `A` 记录指向服务器公网 IP。
- 防火墙：只开 22、80、443。**不要开 3001**。22 最好只允许自己的 IP，并用密钥登录。

## 2. 上传代码（在自己电脑的项目目录执行）

```bash
rsync -av --exclude node_modules --exclude dist --exclude reviews --exclude screenshots --exclude apps/server/data --exclude deploy/data --exclude deploy/backups --exclude deploy/.env ./ root@服务器IP:/opt/partygame/
```

这样不会带上本机的账号和战绩，线上从空数据库开始。

## 3. 第一次启动（在服务器上执行）

```bash
cd /opt/partygame/deploy
cp .env.example .env
nano .env                                  # 填域名
mkdir -p data backups
chown 1000:1000 data backups               # 服务不以 root 运行，需要这两个目录的写权限
docker compose up -d --build
```

打开 `https://你的域名/api/health`，看到 `"ok":true` 就成功了。HTTPS 证书由 Caddy 自动申请和续期。

## 4. 邀请码

默认必须有邀请码才能进来；进来过的设备和已注册账号不用再填。

```bash
docker compose exec partygame node apps/server/dist/admin-cli.js invite create --uses 10 --days 30 --note 大学同学
docker compose exec partygame node apps/server/dist/admin-cli.js invite list
docker compose exec partygame node apps/server/dist/admin-cli.js invite revoke 邀请码
```

把 `https://你的域名/?invite=邀请码` 发给朋友，点开就能进。也可以加在房间链接后面：`https://你的域名/room/房间码?invite=邀请码`。

## 5. 管理账号

```bash
docker compose exec partygame node apps/server/dist/admin-cli.js user reset-password 用户名
docker compose exec partygame node apps/server/dist/admin-cli.js user delete 用户名 --yes
docker compose exec partygame node apps/server/dist/admin-cli.js stats
```

- 重置密码会打印一个新密码，并让对方的所有设备退出登录。
- 不想出现的昵称词，一行一个写进 `config/nickname-blocklist.txt`，再执行 `docker compose restart partygame`。

## 5.1 桌友会员兑换码（A 方案）与单游戏下架开关

默认配置（可通过 `deploy/.env` 调整）：
- 全部游戏平等开放，单人 + AI 试玩不限次数；
- 任一在座会员可为全桌解锁无限好友局、高手电脑、主题桌面和进阶战报。保持 `HARD_BOT_MEMBERS_ONLY=1` 即可。设置为 0 后所有桌都可用高手电脑。
- `FREE_PLAY_MODE=daily` 按房主每天 `FREE_DAILY_FRIEND_MATCHES=5` 局计。已部署实例保留显式设置，设 0 可取消局数限制。
- `FREE_PLAY_MODE=minutes` 使用 `FREE_PLAY_MINUTES=45`。可改为 60 或 90。按北京时间每日首次多人开局开始计时。任一在座真人仍在时间窗内即可开局。
- `FREE_PLAY_MODE=weekly` 使用 `FREE_WEEKLY_PARTIES=3`，每周按房主和独立聚会计，同一场换游戏继续玩。
- `FREE_FIRST_PARTY=1` 可让房主的首场多人聚会免费。默认 0。练习局不消耗额度。额度只限制新开局。
- 绑定账号后可自助领取一次 3 天体验，也可以用管理员兑换码。当前没有收款入口。更多说明见 [聚会模式](../docs/club/README.md)。

生成会员兑换码：

```bash
docker compose exec partygame node apps/server/dist/admin-cli.js redeem create --days 30 --uses 1 --note 桌友月卡
docker compose exec partygame node apps/server/dist/admin-cli.js redeem create --days 90 --uses 1 --note 桌友季卡
docker compose exec partygame node apps/server/dist/admin-cli.js redeem create --days 365 --uses 1 --note 桌友年卡
docker compose exec partygame node apps/server/dist/admin-cli.js redeem create --days 0 --uses 1 --note 创始永久会员
docker compose exec partygame node apps/server/dist/admin-cli.js redeem list
docker compose exec partygame node apps/server/dist/admin-cli.js redeem revoke 兑换码
```

如果需要临时下架某款游戏（首页自动隐藏并拦截新建该游戏房间），在 `deploy/.env` 里填写 `DISABLED_GAMES`（例如 `DISABLED_GAMES=arknova`）后执行 `docker compose up -d` 即可 1 分钟内生效。

## 6. 备份（一定要设）

先手动试一次：

```bash
docker compose exec -T partygame node apps/server/dist/admin-cli.js backup
```

再用 `crontab -e` 加一行，每天凌晨 4 点备份，保留最近 14 份：

```
0 4 * * * cd /opt/partygame/deploy && docker compose exec -T partygame node apps/server/dist/admin-cli.js backup >> /var/log/partygame-backup.log 2>&1
```

备份在 `deploy/backups/`。它和服务器在同一块盘上，所以还要打开云厂商的快照，或定期下载到自己电脑。

恢复：

```bash
docker compose stop partygame
rm -f data/partygame.db-wal data/partygame.db-shm
cp backups/要恢复的文件.db data/partygame.db
chown 1000:1000 data/partygame.db
docker compose start partygame
```

## 7. 更新

重新执行第 2 步上传，再在服务器上执行：

```bash
cd /opt/partygame/deploy && docker compose up -d --build
```

没玩完的牌局会保留，玩家会自动重连。如果这次更新改了某款游戏的规则代码，最好等没人玩的时候再更新。

## 8. 出问题时

```bash
docker compose ps
docker compose logs --tail 100 partygame
docker compose logs --tail 100 caddy
```

- 证书申请失败：检查域名解析是否生效，80 和 443 是否放行。
- 服务端反复重启，日志里有 `unable to open database file` 或 `readonly database`：重新执行 `chown 1000:1000 data backups`。
- 所有人都提示「操作太频繁」：检查 `TRUST_PROXY` 是不是 1。前面如果又加了一层 CDN，就在 `.env` 里加一行 `TRUST_PROXY=2`，并让服务器只接受来自该 CDN 的请求。

## 9. 真机测试

邀请朋友之前，用真手机和微信按 [真机测试清单](./PHONE-TEST.md) 走一遍。

## 10. 上线后

- 用云厂商的监控或其他可用性监控，定时访问 `/api/health`。
- 内地能访问的网站，要在开通后 30 天内做公安联网备案；拿到的备案号填进 `.env` 的 `SITE_POLICE`，再重新构建。
