import { isStoryGame } from '@partygame/shared';
import type { InternalRoom } from './model.js';

/**
 * Bots wait a bit longer when the previous action was a move, so clients have time to
 * play the animations (dice throw ~1.15s, moves up to ~2s) before the next roll.
 */
export function botDelayFor(room: InternalRoom, botDelayMs: number): number {
  const phase = (room.rawGameState as { phase?: string } | null)?.phase;
  if (isStoryGame(room.gameType)) {
    const answered = (room.rawGameState as { answers?: (string | null)[] } | null)?.answers?.some((a) => a !== null);
    return Math.round(botDelayMs * (answered ? 0.44 : 1.45));
  }
  if (room.gameType === 'valley') {
    // 骰子街: let the dice land (adjust) and the coins fly (build) before the next step.
    if (phase === 'adjust') return Math.round(botDelayMs * 2.2);
    if (phase === 'build') return Math.round(botDelayMs * 3);
    return Math.round(botDelayMs * 1.6);
  }
  if (room.gameType === 'talisman') {
    // 出包魔法师: each call has a ~1s reveal; a finished round shows every hidden talisman first.
    const st = room.rawGameState as {
      turnCasts?: number;
      turnCount?: number;
      lastRound?: { atTurn: number } | null;
    };
    if (st.lastRound && st.turnCount === st.lastRound.atTurn + 1 && !st.turnCasts)
      return Math.round(botDelayMs * 5);
    return Math.round(botDelayMs * (st.turnCasts ? 2 : 2.6));
  }
  if (room.gameType === 'fengsheng') {
    // 风声: quick "no response" passes, a beat to read a card someone just played, longer for real choices.
    const st = room.rawGameState as { prompt: { kind: string }; window: { stack: unknown[] } | null };
    const k = st.prompt.kind;
    if (k === 'respond') return Math.round(botDelayMs * (st.window && st.window.stack.length ? 1.4 : 0.7));
    if (k === 'decide') return Math.round(botDelayMs * 1.8);
    if (k === 'main') return Math.round(botDelayMs * 2.4);
    return Math.round(botDelayMs * 1.1);
  }
  if (room.gameType === 'sixth') {
    // 谁是牛头王: after a reveal, let the cards slide into their rows (and a new round deal) before
    // bots pick again; within a turn, bots put their hidden cards down in quick succession.
    const st = room.rawGameState as {
      players: Array<{ chosen: number | null }>;
      last: { steps: unknown[]; roundEnd: unknown } | null;
      pending: unknown[];
    };
    // Client animation lengths (ms) are tuned for the default 650 ms delay.
    const k = botDelayMs / 650;
    if (phase === 'pick') return Math.round(k * (1700 + st.pending.length * 480));
    if (st.players.some((p) => p.chosen !== null)) return Math.round(botDelayMs * 0.45);
    if (!st.last) return Math.round(botDelayMs * 1.6);
    return Math.round(k * (1300 + st.last.steps.length * 480 + (st.last.roundEnd ? 2600 : 0)));
  }
  if (room.gameType === 'isle') {
    // 卡坦岛: after a roll let the dice land and the resource cards fly to their owners;
    // trade answers and discards are quick, the rest a normal beat.
    const st = room.rawGameState as { offer: unknown; events: Array<{ kind: string }> };
    const k = botDelayMs / 650;
    if (phase === 'discard') return Math.round(botDelayMs * 0.8);
    if (st.offer) return Math.round(botDelayMs * 1.1);
    const last = st.events[st.events.length - 1]?.kind;
    if (last === 'roll') return Math.round(k * 2100);
    if (last === 'turn') return Math.round(k * 1100);
    if (phase === 'robber' || phase === 'steal') return Math.round(k * 1000);
    return Math.round(k * 900);
  }
  if (room.gameType === 'avalon') {
    // 阿瓦隆: give players time to read revealed votes and mission cards; simultaneous hidden picks follow quickly.
    const st = room.rawGameState as {
      votes: Record<number, boolean>;
      questPlays: Record<number, boolean>;
      events: Array<{ kind: string }>;
    };
    const k = botDelayMs / 650;
    if (phase === 'vote' && Object.keys(st.votes).length > 0) return Math.round(botDelayMs * 0.45);
    if (phase === 'quest' && Object.keys(st.questPlays).length > 0) return Math.round(botDelayMs * 0.55);
    if (phase === 'assassinate') return Math.round(k * 2200);
    // Each bot holds the floor long enough for its speech bubble to be read.
    if (phase === 'discuss') return Math.round(k * 1500);
    const last = st.events[st.events.length - 1]?.kind;
    // Cards fly to the table, then flip one by one (~0.7s + 0.26s each) before the result lands.
    if (last === 'questReveal') return Math.round(k * 3300);
    if (last === 'voteReveal') return Math.round(k * 1900);
    if (last === 'lady') return Math.round(k * 1500);
    if (last === 'propose') return Math.round(k * 1100);
    return Math.round(k * 1300);
  }
  if (room.gameType === 'lastcard') {
    // UNO: a played card flies to the pile (~0.5s); drawn cards fly in one after another.
    const st = room.rawGameState as { events: Array<{ kind: string; count?: number }> };
    const k = botDelayMs / 650;
    const last = st.events[st.events.length - 1];
    if (phase === 'drawn') return Math.round(k * 700);
    if (last?.kind === 'draw') return Math.round(k * (650 + Math.min(8, last.count ?? 1) * 140));
    if (last?.kind === 'skip' || last?.kind === 'reverse') return Math.round(k * 1250);
    // A challenge result (and the revealed hand) needs a moment to read.
    if (last?.kind === 'challenge') return Math.round(k * 1800);
    return Math.round(k * 1000);
  }
  if (room.gameType === 'citadels') {
    // 富饶之城: quick secret draft picks; give dramatic beats for reveals, builds, steals, and destructions.
    const st = room.rawGameState as { events: Array<{ kind: string }> };
    const k = botDelayMs / 650;
    if (phase === 'draft') return Math.round(k * 650);
    if (phase === 'choose_draw' || phase === 'graveyard') return Math.round(k * 750);
    const last = st.events[st.events.length - 1]?.kind;
    if (last === 'call_char' || last === 'steal_trigger' || last === 'destroy') return Math.round(k * 1450);
    if (last === 'assassinate' || last === 'steal_declare' || last === 'build') return Math.round(k * 1100);
    return Math.round(k * 850);
  }
  if (room.gameType === 'arknova') {
    // 方舟动物园: fast simultaneous barriers, crisp beats for building/animals/breaks.
    const st = room.rawGameState as { events: Array<{ kind: string }> };
    const k = botDelayMs / 650;
    if (phase === 'opening_draft' || phase === 'break_discard' || phase === 'cp10_discard')
      return Math.round(k * 380);
    const last = st.events[st.events.length - 1]?.kind;
    if (last === 'break' || last === 'end_trigger') return Math.round(k * 1350);
    if (last === 'animal' || last === 'project' || last === 'sponsor') return Math.round(k * 950);
    return Math.round(k * 700);
  }
  if (room.gameType === 'greed') {
    // 印加宝藏: quick hidden decision stagger; leave time to read revealed cards & round summaries.
    const st = room.rawGameState as {
      players: Array<{ inTemple: boolean; choice: unknown }>;
      lastStep: { roundEnd: unknown } | null;
    };
    const k = botDelayMs / 650;
    if (st.players.some((p) => p.inTemple && p.choice !== null)) {
      return Math.round(botDelayMs * 0.4);
    }
    if (st.lastStep?.roundEnd) return Math.round(k * 3400);
    if (st.lastStep) return Math.round(k * 1750);
    return Math.round(k * 1200);
  }
  if (room.gameType === 'codenames') {
    // 行动代号: pause cleanly for reading clues and revealing cards.
    const k = botDelayMs / 650;
    if (phase === 'clue') return Math.round(k * 1500);
    return Math.round(k * 1250);
  }
  if (room.gameType === 'monopoly') {
    // 大富翁: crisp beat for dice, buying, trading, and debt decisions.
    const k = botDelayMs / 650;
    if (phase === 'buy' || phase === 'trade' || phase === 'debt') return Math.round(k * 900);
    if (phase === 'manage') return Math.round(k * 850);
    return Math.round(k * 1250);
  }
  if (room.gameType === 'mosaic') {
    // 花砖物语: pause briefly after a round-end tiling score, brisk drafting beats otherwise.
    const st = room.rawGameState as { events: Array<{ kind: string }> };
    const k = botDelayMs / 650;
    const last = st.events[st.events.length - 1]?.kind;
    if (last === 'round_score') return Math.round(k * 1900);
    return Math.round(k * 850);
  }
  if (room.gameType === 'duel') {
    // 七大奇迹：对决: brisk drafting & wonder beats; pause slightly longer on age transitions or token triggers.
    const st = room.rawGameState as { events: Array<{ kind: string }> };
    const k = botDelayMs / 650;
    const last = st.events[st.events.length - 1]?.kind;
    if (phase === 'wonder_draft') return Math.round(k * 700);
    if (last === 'age_start' || last === 'wonder') return Math.round(k * 1350);
    return Math.round(k * 900);
  }
  if (room.gameType === 'drift') {
    // 雾海孤舟: quick salvage picks, a readable beat for fights and the dusk sea card.
    const st = room.rawGameState as { events: Array<{ kind: string }> };
    const k = botDelayMs / 650;
    const last = st.events[st.events.length - 1]?.kind;
    if (phase === 'salvage') return Math.round(k * 800);
    if (last === 'grab' || last === 'seize' || last === 'death' || last === 'sea') return Math.round(k * 1500);
    return Math.round(k * 1050);
  }
  if (room.gameType === 'foundry') {
    // 工业革命：伯明翰: measured beat for industrial planning, pause slightly on era transitions or round ends.
    const st = room.rawGameState as { events: Array<{ kind: string }> };
    const k = botDelayMs / 650;
    const last = st.events[st.events.length - 1]?.kind;
    if (phase === 'bonus_develop' || phase === 'debt') return Math.round(k * 800);
    if (last === 'era_start' || last === 'era_score' || last === 'round_end') return Math.round(k * 1500);
    return Math.round(k * 1050);
  }
  if (room.gameType === 'gomoku' || room.gameType === 'xiangqi') {
    // 五子棋 / 中国象棋: a short think before each move; answers to undo or draw requests come quickly.
    const st = room.rawGameState as { request: unknown };
    const k = botDelayMs / 650;
    return Math.round(k * (st.request ? 700 : 900));
  }
  if (room.gameType === 'holdem') {
    // 德州扑克: crisp betting tempo; give showdown a readable pause when bots auto-advance.
    const k = botDelayMs / 650;
    return Math.round(k * (phase === 'hand_over' ? 1600 : 850));
  }
  if (room.gameType === 'doudizhu' || room.gameType === 'guandan') {
    // 斗地主 / 掼蛋: a card player's rhythm; a longer look at the result between hands.
    const k = botDelayMs / 650;
    return Math.round(
      k *
        (phase === 'round_over' || phase === 'hand_over'
          ? 1600
          : phase === 'bidding' || phase === 'tribute'
            ? 900
            : 800),
    );
  }
  if (room.gameType === 'dengyan') {
    // 干瞪眼: brisk card-shedding rhythm; brief pause on round settlement.
    const k = botDelayMs / 650;
    return Math.round(k * (phase === 'round_over' ? 1500 : 750));
  }
  if (room.gameType === 'railway') return Math.round(botDelayMs * (phase === 'second' ? 0.7 : 1.3));
  if (room.gameType === 'luckybox') {
    // 超级幸运盒子: everyone plays at once — give a fresh number a beat, then let the rest follow quickly.
    const st = room.rawGameState as { players: Array<{ status: string }> };
    if (phase === 'draft') return Math.round(botDelayMs * 1.6);
    const someoneDone = st.players.some((p) => p.status === 'done');
    return Math.round(botDelayMs * (someoneDone ? 0.4 : 1.6));
  }
  if (phase === 'discard') return Math.round(botDelayMs * 0.8); // 璀璨宝石: returning extra gems
  return phase === 'roll' ? Math.round(botDelayMs * 2.2) : Math.round(botDelayMs * 2);
}
