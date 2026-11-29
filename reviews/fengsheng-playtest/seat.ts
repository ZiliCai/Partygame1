// This module's only input is my projected seat view. It has no simulator state or RNG.
import { fengshengEngine as E, fsCount } from '../../packages/shared/src/games/fengsheng/engine.js';
import { fsCard, fsFactionTable } from '../../packages/shared/src/games/fengsheng/data.js';
import type { FsAction, FsColor, FsFaction, FsFunc, FsPending, FsState } from '../../packages/shared/src/games/fengsheng/types.js';

const keep: Record<FsFunc, number> = { counter: 1.1, intercept: 0.85, burn: 0.8, lock: 0.65, decode: 0.45, return: 0.3, divert: 0.2, probe: 0.25, chaos: 0.1 };
const sides: FsFaction[] = ['red', 'blue', 'grey'];

function beliefs(v: FsState, me: number) {
  const quota = fsFactionTable(v.players.length, v.config.simple);
  const odds = v.players.map((_, i) => {
    const known = v.players[i].faction ?? v.probeNotes.find((n) => n.proberIdx === me && n.targetIdx === i && n.matched)?.bet;
    return { known, weights: { red: 1, blue: 1, grey: 1 } };
  });
  for (const { known } of odds) if (known) quota[sides.indexOf(known)]--;
  for (const [i, o] of odds.entries()) {
    sides.forEach((f, j) => { o.weights[f] = o.known ? Number(o.known === f) : quota[j]; });
    if (o.known) continue;
    for (const e of v.history) {
      if (e.t === 'obtain') {
        const c = fsCard(e.card).color;
        if (c === 'black') continue;
        if (e.by === i && (e.how === 'accept' || e.how === 'intercept')) o.weights[c] *= e.knew ? 2.7 : 1.1;
        if (e.sender === i && e.mode === 'direct' && e.by !== i) o.weights[c] *= 1.45;
      } else if (e.t === 'decline' && e.by === i && e.card !== null) {
        const c = fsCard(e.card).color;
        if (c !== 'black') o.weights[c] *= 0.6;
      }
    }
    for (const n of v.probeNotes) if (n.proberIdx === me && n.targetIdx === i && !n.matched) o.weights[n.bet] = 0;
    const total = Object.values(o.weights).reduce((a, b) => a + b, 0);
    if (total) for (const f of sides) o.weights[f] /= total;
  }
  return odds.map((o) => o.weights);
}

export function chooseSeatAction(v: FsState, seat: number): { action: FsAction; reason: string } {
  const me = v.players.findIndex((p) => p.seatIndex === seat);
  const p = v.players[me], f = p.faction!, role = p.role!;
  const odds = beliefs(v, me);
  const actions = E.getLegalActions(v, seat);
  const t = v.transit, top = v.window?.stack.at(-1);
  const known = t && t.cardId >= 0 ? fsCard(t.cardId).color : null;
  const goal = new Set<FsColor>();
  if (f !== 'grey') goal.add(f);
  else if (['laoqiang', 'chuzhang'].includes(role)) goal.add('red');
  else if (['yidianyuan', 'emeifeng'].includes(role)) goal.add('blue');
  else if (['liujie', 'qibai'].includes(role)) { goal.add('red'); goal.add('blue'); }
  const hoard = f === 'grey' && (role === 'laojin' || role === 'aashi');
  const black = (i: number) => fsCount(v.players[i], 'black');
  const suicidal = f === 'grey' && ((role === 'xiaobai' && v.deaths === 0) ||
    (role === 'laogui' && p.hand.filter((id) => fsCard(id).color === 'red').length >= 4));
  const ally = (i: number) => i === me ? 1 : f === 'grey' ? 0 : odds[i][f];
  const threat = (i: number) => {
    if (f === 'red') return odds[i].blue;
    if (f === 'blue') return odds[i].red;
    if (['shanling', 'daofeng'].includes(role)) return odds[i].red;
    if (['heimeigui', 'xiaomage'].includes(role)) return odds[i].blue;
    return 0.4;
  };
  const nextStop = (reverse = false) => {
    if (!t) return me;
    if (t.mode === 'direct') return t.hops || t.skipped.includes(t.targetIdx!) ? t.senderIdx : t.targetIdx!;
    for (let k = 1; k <= v.players.length; k++) {
      const i = (t.holderIdx + k * t.dir * (reverse ? -1 : 1) + v.players.length) % v.players.length;
      if (i === t.senderIdx || (v.players[i].alive && !t.skipped.includes(i))) return i;
    }
    return t.senderIdx;
  };
  const mineValue = (color: FsColor) => {
    if (color === 'black') return suicidal ? 3 : black(me) === 2 ? -30 : role === 'liujie' && f === 'grey' ? 1 : -3;
    return goal.has(color) ? 3 + 2 * fsCount(p, color) : 0.1;
  };
  // Utility of letting this particular stack entry stand, from my seat.
  const benefit = (entry: FsPending): number => {
    const i = entry.targetIdx;
    switch (entry.func) {
      case 'counter': return -benefit(v.window!.stack[entry.cancels!]);
      case 'intercept':
        if (entry.userIdx === me) return known ? mineValue(known) : 0;
        if (known && known !== 'black' && fsCount(v.players[entry.userIdx], known) >= 2)
          return odds[entry.userIdx][known] * (goal.has(known) && f !== 'grey' ? 7 : -9);
        return goal.has(known!) && ally(entry.userIdx) < 0.45 ? -2.2 : 0;
      case 'lock':
        if (entry.userIdx === me) return 3;
        if (i === me && (known === 'black' || !known)) return -1 - 1.6 * black(me);
        return 0;
      case 'burn': return i === null ? 0 : 3 * (ally(i) - threat(i));
      case 'chaos': return black(me) === 2 && !suicidal ? -5 : 0;
      case 'probe':
        if (entry.cardId < 0) return 0;
        if (i === me && fsCard(entry.cardId).probe?.bet === f)
          return fsCard(entry.cardId).probe?.effect === 'draw2' ? 3 : -1.5;
        return entry.userIdx === me ? 1.3 : 0;
      case 'return': return t?.senderIdx === me && known ? mineValue(known) : 0;
      case 'divert': return i === me && known ? -mineValue(known) : 0;
      default: return 0;
    }
  };

  function score(a: FsAction): [number, string] {
    if (a.type === 'pass') return [0, v.prompt.kind === 'post' ? '留牌，结束回合' : '保留响应牌'];
    if (a.type === 'discard') {
      const card = fsCard(a.cardId);
      return [-keep[card.func] - (hoard && role === 'laojin' && card.color !== 'black' ? 2 : 0), '弃掉较不需要的功能牌'];
    }
    if (a.type === 'decline') return [0, known ? '让这份情报继续走' : '不替发件人承担暗牌风险'];
    if (a.type === 'accept') {
      if (known) {
        if (!goal.has(known) && known !== 'black' && v.players.some((q, i) => q.alive && i !== me && odds[i][known] >= 0.45 && fsCount(q, known) >= 2))
          return [3, '收走对手可能用来凑第三张的明牌'];
        if (mineValue(known) === 0.1) return [v.turnCount <= 4 ? 0.25 : -1, '开局收一张异色明牌，模糊阵营'];
        return [mineValue(known), '按已知颜色与自己的任务收牌'];
      }
      const trust = ally(t!.senderIdx);
      const sender = v.players[t!.senderIdx];
      const denyReturn = t!.mode === 'direct' && (['red', 'blue'] as const).some((c) => !goal.has(c) && odds[t!.senderIdx][c] > 0.55 && fsCount(sender, c) === 2);
      if (!suicidal && black(me) === 2) return [-10, '已有两黑，拒绝盲收'];
      return [suicidal || trust > 0.52 || denyReturn || (black(me) === 0 && goal.size > 0 && t!.mode === 'secret') ? 1 : -1,
        denyReturn ? '截断发件人收回第三张的机会' : '按发件人可信度与黑牌余量盲收'];
    }
    const card = fsCard(a.cardId);
    const i = a.target === undefined ? me : v.players.findIndex((q) => q.seatIndex === a.target);
    if (a.type === 'send') {
      let value = mineValue(card.color) * 0.34 - keep[card.func];
      let why = '沿座次传递，保留更有用的功能牌';
      if (card.mode === 'direct') {
        const lock = v.turnLocks.includes(i) || p.hand.some((id) => id !== a.cardId && fsCard(id).func === 'lock');
        if (card.color === 'black') {
          value += lock ? threat(i) * (3 + 3 * black(i)) - 4 * ally(i) : -2;
          why = '结合锁定评估送黑及弹回风险';
        } else {
          value += ally(i) * (goal.has(card.color) ? 3 + fsCount(v.players[i], card.color) : 0)
            - (!goal.has(card.color) ? odds[i][card.color] * (1 + 3 * fsCount(v.players[i], card.color)) : 0);
          if (goal.has(card.color) && fsCount(p, card.color) === 2 && black(i) === 2) value += 7;
          why = black(i) === 2 && goal.has(card.color) ? '押两黑目标会拒收，让好情报弹回' : '按阵营线索与双方情报数选择直达目标';
        }
      } else if (card.mode === 'text' && card.color !== 'black') value += goal.has(card.color) ? 0.4 : -0.5;
      return [value - 6, why]; // compare the best send with deliberate main-phase plays below
    }
    if (v.prompt.kind === 'main' && p.hand.length === 1) return [-100, '保留本回合必须传出的最后一张'];
    const idle = v.prompt.kind === 'main' ? -20 : -2;
    switch (card.func) {
      case 'probe': {
        const bet = card.probe!, chance = odds[i][bet.bet];
        if (hoard || chance === 0 || chance === 1) return [idle, '保留试探'];
        const info = 4 * chance * (1 - chance);
        const cost = chance * (card.probe!.effect === 'draw2' ? 2 * threat(i) : ally(i));
        return [1.2 + info - cost, '向身份尚未确定的人试探，同时估计奖惩落在谁身上'];
      }
      case 'chaos':
        return [!hoard && black(me) < 2 && (suicidal || [...goal].some((c) => fsCount(p, c) === 2)) ? 2 : idle, '只在随机发牌有望完成任务时发动'];
      case 'burn':
        return [black(i) === 2 && (i === me ? !suicidal : ally(i) > 0.65) ? 5 : idle, '先清除自己或可信队友的第二张黑情报'];
      case 'lock':
        if (!t || i === t.senderIdx || nextStop() !== i) return [idle, '等看清路线再锁'];
        if (known === 'black' && threat(i) > 0.35 && threat(i) > ally(i)) return [4 + black(i), '把黑情报锁在疑似敌方的下一站'];
        return [known && goal.has(known) && ally(i) > 0.67 && fsCount(v.players[i], known) >= 2 ? 8 : idle, '锁住可能替本队完成胜利的接收者'];
      case 'intercept':
        if (top && top.func !== 'intercept') return [idle, '等截获的净收益更明确'];
        return [known ? mineValue(known) - 0.6 : idle, '截获已知的任务颜色'];
      case 'counter':
        return [top ? -benefit(top) - 1.1 : idle, '从栈顶反推识破链，阻止不利结算'];
      case 'decode':
        return [!known && !v.turnLocks.includes(me) ? 2 : idle, '接收前先查验暗牌'];
      case 'return':
        return [known === 'black' && t?.mode !== 'direct' && t?.senderIdx === nextStop(true) ? 2 : idle, '估计掉头后谁承担风险'];
      case 'divert':
        return [t && known === 'black' && nextStop() === i && black(i) >= 1 && ally(i) >= 0.65 && !suicidal ? 3 : idle, '让黑情报绕开危险座位'];
    }
  }
  const ranked = actions.map((action) => {
    const [value, reason] = score(action);
    return { action, reason, value };
  }).sort((a, b) => b.value - a.value);
  if (!ranked.length) throw new Error('我的视图没有合法动作');
  return ranked[0];
}
