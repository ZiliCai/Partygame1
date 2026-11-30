import { classic40 } from './classic40.js';
import type { MonoCardDef, MonoCardEffect, MonoColorGroup, MonoMapDef, MonoNode, MonoTileKind } from '../types.js';

type Space = Exclude<MonoTileKind, 'property' | 'tax'> | 'tax100' | 'tax200' | 'toll100' | number;
type Row = [name: string, space: Space, x: number, y: number, side: NonNullable<MonoNode['side']>, next?: number[]];
type Region = [group: MonoColorGroup, name: string, labelX: number, labelY: number];
type Card = [title: string, effect: MonoCardEffect];

function themedDeck(deck: MonoCardDef['deck'], cards: Card[], nodes: MonoNode[], currency: string): MonoCardDef[] {
  function rule(e: MonoCardEffect): string {
    switch (e.type) {
      case 'move': return `前往${nodes[e.target].name}，途中经过银行可领工薪。`;
      case 'nearest_station': return '前往最近的交通站点，遇到对方站点支付双倍租金。';
      case 'nearest_utility': return '前往最近的公共事业，如需付租，按本次点数的 10 倍支付。';
      case 'cash': return `${e.delta > 0 ? '领取' : '支付'} ${currency}${Math.abs(e.delta)}。`;
      case 'bail_card': return '保留凭证，可用于离开暂留区。';
      case 'go_jail': return '直接前往暂留区，途中不领工薪。';
      case 'move_rel': return `沿来路退回 ${-e.steps} 格。`;
      case 'repairs': return `每栋小屋支付 ${currency}${e.houseCost}，每座酒店支付 ${currency}${e.hotelCost}。`;
      case 'pay_each': return `向每位仍在局内的对手支付 ${currency}${e.amount}。`;
      case 'collect_each': return `每位仍在局内的对手付你 ${currency}${e.amount}。`;
    }
  }
  return cards.map(([title, effect], i) => ({ id: deck + (i + 1), deck, title, text: rule(effect), effect }));
}

export function themedMap(info: Pick<MonoMapDef, 'id' | 'name' | 'currency' | 'tagline' | 'summary' | 'intro'>,
  rows: Row[], districts: Region[], chance: Card[], fate: Card[]): MonoMapDef {
  const nodes: MonoNode[] = rows.map(([name, space, x, y, side, next], index) => {
    const node = { name, x, y, side, index, next: next ?? [index + 1] };
    // Numeric slots inherit a specific deed's entire classic price and rent ladder.
    if (typeof space === 'number') return { ...classic40.nodes[space], ...node };
    if (space === 'toll100') return { ...node, kind: 'tax', taxAmount: 100, taxOnPass: true };
    if (space === 'tax100' || space === 'tax200') return { ...node, kind: 'tax', taxAmount: space === 'tax100' ? 100 : 200 };
    if (space === 'station' || space === 'utility') return { ...node, kind: space, price: space === 'station' ? 200 : 150 };
    return { ...node, kind: space };
  });
  const groups = Object.fromEntries(districts.map(([group, name]) => [group, { ...classic40.groups[group], name }]));
  const regions = districts.map(([group, name, labelX, labelY]) => ({
    name, color: groups[group].color, nodes: nodes.filter(n => n.group === group).map(n => n.index), labelX, labelY,
  }));
  return {
    ...info, groups, regions, shape: 'network', nodes,
    cols: Math.max(...nodes.map(n => n.x)) + 1, rows: Math.max(...nodes.map(n => n.y)) + 1,
    start: 0, jail: nodes.find(n => n.kind === 'jail')!.index, banks: nodes.filter(n => n.kind === 'go').map(n => n.index),
    salary: classic40.salary, sightBonus: 50, stationRents: classic40.stationRents, utilityMultipliers: [4, 10],
    countMortgagedStations: true, houseSupply: { houses: 32, hotels: 12 }, defaultFastRounds: 35,
    chance: themedDeck('chance', chance, nodes, info.currency), fate: themedDeck('fate', fate, nodes, info.currency),
  };
}
