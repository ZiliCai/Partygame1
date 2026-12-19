import { describe, expect, it } from 'vitest';
import { GAME_CATALOG } from './catalog.js';
import { SIMILAR_GAME, foundBySimilar, matchesGame } from './gameNames.js';

const find = (query: string) => GAME_CATALOG.filter((g) => matchesGame(g, query)).map((g) => g.id);

describe('finding a game by name', () => {
  it('finds games by their well-known name, English title and former name', () => {
    expect(find('卡坦')).toEqual(['isle']);
    expect(find('catan')).toEqual(['isle']);
    expect(find('丰饶岛')).toEqual(['isle']);
    expect(find('uno')).toEqual(['lastcard']);
    expect(find('牛头王')).toEqual(['sixth']);
    expect(find('阿瓦隆')).toEqual(['avalon']);
    expect(find('6nimmt!')).toEqual(['sixth']);
  });

  it('ignores spaces and punctuation, and treats an empty search as everything', () => {
    expect(find('七大奇迹对决')).toEqual(['duel']);
    expect(find(' 7 wonders: duel ')).toEqual(['duel']);
    expect(find('伯明翰')).toEqual(['foundry']);
    expect(find('  ')).toHaveLength(GAME_CATALOG.length);
    expect(find('！')).toHaveLength(GAME_CATALOG.length);
    expect(find('没有这款游戏')).toEqual([]);
  });

  it('leads from a published title to the game that resembles it, and says so', () => {
    const beacon = GAME_CATALOG.find((g) => g.id === 'beacon')!;
    expect(find('死亡寒冬')).toEqual(['beacon']);
    expect(foundBySimilar(beacon, '死亡寒冬')).toBe(true);
    expect(foundBySimilar(beacon, '极夜灯塔')).toBe(false);
    expect(foundBySimilar(beacon, '')).toBe(false);
    for (const g of GAME_CATALOG) expect(SIMILAR_GAME[g.id]).not.toBe(g.name);
  });

  it('gives every game its own name', () => {
    expect(new Set(GAME_CATALOG.map((g) => g.name)).size).toBe(GAME_CATALOG.length);
  });
});
