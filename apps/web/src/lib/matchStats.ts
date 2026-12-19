import { isStoryGame, STORY_LIBRARY, type GameType } from '@partygame/shared';

/** One-line summary of a player's match stats, worded for each game. */
export function matchStatLine(gameType: GameType, stats: Record<string, number | string>): string {
  const n = (key: string) => Number(stats[key] ?? 0);
  if (isStoryGame(gameType)) {
    const [a, b] = STORY_LIBRARY[gameType].metrics;
    return n('score') + ' 分 · ' + a + ' ' + n('major') + ' · ' + b + ' ' + n('minor');
  }
  if (gameType === 'isle') return `${n('points')} 分 · 城镇 ${n('cities')} 座 · 村庄 ${n('settlements')} 座`;
  if (gameType === 'avalon') {
    return `${n('won') ? '获胜' : '落败'} · ${n('good') ? '蓝方' : '红方'} · 出征 ${n('questsJoined')} 次`;
  }
  if (gameType === 'lastcard') return `${n('cards') ? `剩 ${n('cards')} 张 · ${n('left')} 分` : '出完手牌'} · 出牌 ${n('played')} 张 · 摸牌 ${n('drawn')} 张`;
  if (gameType === 'citadels') return `${n('score')} 分 · 建成 ${n('districts')} 座 · 拆城 ${n('destroyed')} 次`;
  if (gameType === 'arknova') return `${n('score')} 分 · 魅力 ${n('appeal')} · 保护 ${n('cp')} · 动物 ${n('animals')} 只`;
  if (gameType === 'greed') return `${n('gems')} 宝石 · 圣物 ${n('relics')} 件 · 塌方 ${n('busts')} 次`;
  if (gameType === 'codenames') return `${n('won') ? '获胜' : '落败'} · ${n('isSpymaster') ? `出题 ${n('clues')} 次` : `猜中 ${n('hits')} 词`}`;
  if (gameType === 'monopoly') {
    const currency = ['¥', '€'].find(c => 'rent' + c in stats) ?? '$';
    return `净资产 ${currency}${n('worth')} · 地产 ${n('props')} 块 · 收租 ${currency}${n('rentCollected')}`;
  }
  if (gameType === 'mosaic') return `${n('score')} 分 · 贴砖 ${n('tilesPlaced')} 块 · 整列 ${n('colsDone')} / 五色 ${n('setsDone')}`;
  if (gameType === 'duel') return `${n('vp')} 分 · 建筑 ${n('cardsBuilt')} 座 · 奇观 ${n('wondersBuilt')} 座 · 科研 ${n('scienceSymbols')} 种`;
  if (gameType === 'gomoku') {
    const how = n('draw') ? '和棋' : n('won') ? (n('reason') === 2 ? '对方认输' : '连成五子') : n('reason') === 2 ? '认输' : '落败';
    return `${n('black') ? '执黑' : '执白'} · ${how} · 落子 ${n('stones')} 手`;
  }
  if (gameType === 'xiangqi') {
    const reason = ['', '绝杀', '困毙', '认输', '长将'][n('reason')] ?? '';
    const how = n('draw') ? '和棋' : n('won') ? `获胜${reason && reason !== '认输' ? `（${reason}）` : n('reason') === 3 ? '（对方认输）' : ''}` : '落败';
    return `${n('red') ? '执红' : '执黑'} · ${how} · ${n('moves')} 步 · 吃子 ${n('captures')}`;
  }
  if (gameType === 'holdem') {
    const profit = n('profit');
    const pText = profit >= 0 ? `+${profit}` : String(profit);
    return `剩余 ${n('chips')} 筹码（${pText}） · 赢 ${n('handsWon')} 手 · 最大池 ${n('biggestPot')}`;
  }
  if (gameType === 'doudizhu') {
    const sc = n('score');
    return `${sc >= 0 ? `+${sc}` : sc} 分 · 赢 ${n('roundsWon')} 局 · 当地主 ${n('landlordRounds')} 次 · 炸弹 ${n('bombs')} 次`;
  }
  if (gameType === 'guandan') return `打到 ${['2','3','4','5','6','7','8','9','10','J','Q','K','A'][n('level')] ?? '2'} · 头游 ${n('firstOuts')} 次 · 炸弹 ${n('bombs')} 次`;
  if (gameType === 'draw') return `${n('score')} 分 · 猜对 ${n('guessed')} 次 · 画被猜中 ${n('drawHits')} 次`;
  if (gameType === 'dengyan') {
    const sc = n('score');
    const sText = sc >= 0 ? `+${sc}` : String(sc);
    return `${sText} 分 · 赢 ${n('roundsWon')} 局 · 炸弹 ${n('bombs')} 次 · 关门 ${n('shutoutsGiven')} 人`;
  }
  if (gameType === 'drift') return `${n('score')} 分 · ${n('survived') ? '活着上岸' : '葬身雾海'} · 牵挂${n('love') ? '生还' : '未保住'} · 宿怨${n('hate') ? '沉海' : '尚在'} · 珍宝 ${n('treasure')}`;
  if (gameType === 'foundry') return `${n('vp')} 分 · 收入 ${n('income') >= 0 ? `+${n('income')}` : n('income')} · 建厂 ${n('built')} 座 · 售出 ${n('sold')} 座`;
  if (gameType === 'sixth') return `罚 ${n('penalty')} 点 · 收牌 ${n('takes')} 次 · 第六张 ${n('sixths')} 次`;
  if (gameType === 'railway') return `${n('score')} 分 · 完成 ${n('completed')} 张车票 · 最长 ${n('longest')} 节`;
  if (gameType === 'luckybox') {
    return `${n('score')} 分 · 满盒 ${n('filled')} 个 · 月亮 ${n('moons')} 个`;
  }
  if (gameType === 'fengsheng') {
    return `${n('won') ? '获胜' : '未胜'} · ${n('alive') ? '存活' : '出局'} · 面前情报 ${n('intel')} 张`;
  }
  if (gameType === 'talisman') {
    return `${n('score')} 分 · 念中 ${n('casts')} 次 · 念空 ${n('misses')} 次 · 收官 ${n('finishes')} 次`;
  }
  if (gameType === 'valley') {
    return `地标 ${n('landmarks')}/4 座 · 建筑 ${n('buildings')} 座 · 余 ${n('coins')} 金`;
  }
  if (gameType === 'gems') {
    return `${n('points')} 分 · 购入卡牌 ${n('cards')} 张 · 贵客 ${n('patrons')} 位`;
  }
  return `抵达 ${n('finishedPieces')}/4 架 · 撞击 ${n('captures')} 次 · 飞跃 ${n('flights')} 次`;
}

/** Lifetime highlights line for the profile page. */
export function highlightLine(gameType: GameType, h: Record<string, number>): string {
  const n = (key: string) => h[key] ?? 0;
  if (isStoryGame(gameType)) {
    const [a, b] = STORY_LIBRARY[gameType].metrics;
    return '累计' + a + ' ' + n('major') + ' · ' + b + ' ' + n('minor');
  }
  if (gameType === 'isle') return `累计城镇 ${n('cities')} 座 · 最长道路 ${n('longest')} 次`;
  if (gameType === 'avalon') {
    return `累计获胜 ${n('won')} 局 · 出征 ${n('questsJoined')} 次 · 刺中梅林 ${n('assassinatedMerlin')} 次`;
  }
  if (gameType === 'lastcard') return `累计出牌 ${n('played')} 张 · 忘喊 UNO ${n('forgot')} 次`;
  if (gameType === 'citadels') return `累计总分 ${n('score')} · 建成 ${n('districts')} 座 · 拆城 ${n('destroyed')} 次`;
  if (gameType === 'arknova') return `累计放养动物 ${n('animals')} 只 · 支持项目 ${n('projects')} 项 · 总得分 ${n('score')}`;
  if (gameType === 'greed') return `累计带回 ${n('gems')} 宝石 · 圣物 ${n('relics')} 件 · 塌方 ${n('busts')} 次`;
  if (gameType === 'codenames') return `累计获胜 ${n('won')} 局 · 猜中 ${n('hits')} 词 · 出题 ${n('clues')} 次`;
  if (gameType === 'monopoly') {
    const rents = ['¥', '€'].filter(c => 'rent' + c in h).map(c => c + n('rent' + c));
    const dollars = n('rentCollected') - n('rent¥') - n('rent€');
    if (dollars || !rents.length || 'rent$' in h) rents.push('$' + dollars);
    return `累计收租 ${rents.join(' / ')} · 盖房 ${n('housesBuilt')} 栋 · 购地 ${n('props')} 块`;
  }
  if (gameType === 'mosaic') return `累计得分 ${n('score')} · 上墙 ${n('tilesPlaced')} 块 · 整列 ${n('colsDone')} / 五色 ${n('setsDone')}`;
  if (gameType === 'duel') return `累计文明分 ${n('vp')} · 建成 ${n('cardsBuilt')} 建筑 · ${n('wondersBuilt')} 奇观`;
  if (gameType === 'gomoku') return `累计获胜 ${n('won')} 局 · 和棋 ${n('draw')} 局 · 落子 ${n('stones')} 手`;
  if (gameType === 'xiangqi') return `累计获胜 ${n('won')} 局 · 和棋 ${n('draw')} 局 · 吃子 ${n('captures')} 个`;
  if (gameType === 'holdem') return `累计赢下 ${n('handsWon')} 手 · 摊牌胜 ${n('showdownsWon')} 次 · 全下 ${n('allIns')} 次`;
  if (gameType === 'doudizhu') return `累计赢下 ${n('roundsWon')} 局 · 地主赢 ${n('landlordWins')} 局 · 春天 ${n('springs')} 次`;
  if (gameType === 'guandan') return `累计头游 ${n('firstOuts')} 次 · 炸弹 ${n('bombs')} 次 · 进贡 ${n('tributes')} 次`;
  if (gameType === 'draw') return `累计猜对 ${n('guessed')} 次 · 抢先 ${n('firsts')} 次 · 画作被猜中 ${n('drawHits')} 人次`;
  if (gameType === 'dengyan') return `累计赢下 ${n('roundsWon')} 局 · 炸弹 ${n('bombs')} 次 · 关门对手 ${n('shutoutsGiven')} 人`;
  if (gameType === 'drift') return `累计生还 ${n('survived')} 次 · 护住牵挂 ${n('love')} 次 · 了结宿怨 ${n('hate')} 次 · 划桨 ${n('rowed')} 海里`;
  if (gameType === 'foundry') return `累计工业分 ${n('vp')} · 建厂 ${n('built')} 座 · 售货 ${n('sold')} 座 · 铺线 ${n('links')} 条`;
  if (gameType === 'sixth') return `累计收牌 ${n('takes')} 次 · 收走 ${n('cards')} 张`;
  if (gameType === 'railway') return `累计完成 ${n('completed')} 张车票 · 线路得分 ${n('routePoints')}`;
  if (gameType === 'luckybox') {
    return `累计满盒 ${n('filled')} 个 · 月亮 ${n('moons')} 个`;
  }
  if (gameType === 'fengsheng') {
    return `累计获胜 ${n('won')} 局 · 存活 ${n('alive')} 局`;
  }
  if (gameType === 'talisman') {
    return `累计念中 ${n('casts')} 次 · 收官 ${n('finishes')} 次`;
  }
  if (gameType === 'valley') {
    return `累计建成地标 ${n('landmarks')} 座 · 建筑 ${n('buildings')} 座`;
  }
  if (gameType === 'gems') {
    return `累计购入卡牌 ${n('cards')} 张 · 迎来贵客 ${n('patrons')} 位 · 总得分 ${n('points')}`;
  }
  return `累计撞击 ${n('captures')} 次 · 累计飞跃 ${n('flights')} 次 · 抵达终点 ${n('finishedPieces')} 架`;
}
