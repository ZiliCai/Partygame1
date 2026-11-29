import assert from 'node:assert/strict';
import { valleyEngine as source } from '../../packages/shared/src/games/valley/engine.js';
import { valleyEngine as model } from './model/engine.js';
import type { ValleyState } from './model/types.js';

if (process.env.VALLEY_VARIANT && process.env.VALLEY_VARIANT !== 'base') throw Error('Check base rules only');
function random(seed: number) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2 ** 32);
}
function observable({logs, startedAt, ...game}: ValleyState) { return game; }
let actions = 0;
for (const n of [2, 3, 4]) {
  const seats = Array.from({length:n}, (_,i)=>({seatIndex:i,userId:String(i),nickname:String(i),avatarId:'fox',isBot:true,isHost:i===0,ready:true,connected:true}));
  for (let k = 0; k < 36; k++) {
    const rngA = random(7919*k+n), rngB = random(7919*k+n);
    let a = source.createInitialState(seats,source.getDefaultConfig(),rngA);
    let b = model.createInitialState(seats,model.getDefaultConfig(),rngB);
    assert.deepEqual(observable(a),observable(b));
    assert.deepEqual(observable(source.projectStateForViewer(a,null)),observable(model.projectStateForViewer(b,null)));
    while(a.phase !== 'finished') {
      const idx=a.currentTurnIdx;
      const la=source.getLegalActions(a,idx), lb=model.getLegalActions(b,idx);
      assert.deepEqual(la,lb);
      const level = k%3===0?'easy':k%3===1?'normal':'hard';
      const aa=source.chooseBotAction(a,idx,rngA,level), ab=model.chooseBotAction(b,idx,rngB,level);
      assert.deepEqual(aa,ab);
      a=source.applyAction(a,idx,aa!,rngA).state;
      b=model.applyAction(b,idx,ab!,rngB).state;
      assert.deepEqual(observable(a),observable(b));
      assert.equal(a.decks.low.length,a.deckCounts.low);
      assert.equal(a.decks.high.length,a.deckCounts.high);
      assert.deepEqual(observable(source.projectStateForViewer(a,idx)),observable(model.projectStateForViewer(b,idx)));
      actions++;
    }
    assert.deepEqual(source.extractMatchResult(a),model.extractMatchResult(b));
  }
}
console.log(JSON.stringify({games:108,actions,matched:true}));
