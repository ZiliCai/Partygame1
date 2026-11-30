import { Fragment, type ReactNode } from 'react';
import type { ArkContinent } from '@partygame/shared';
import { ARK_PARTNER_ZOO_SHAPE, ArkArtImg, ArkIco, ICON_META, type ArkIcoName } from './ArkPieces';

/**
 * Rule text with its game words marked up: resources, animal categories, terrain and science
 * get their icon on a tinted chip; continents get their silhouette and coloured name; buildings
 * and action names get a plain coloured chip. Everything else stays plain text.
 */

type Kw =
  | { kind: 'ico'; ico: ArkIcoName }
  | { kind: 'cont'; cont: ArkContinent }
  | { kind: 'chip'; tone: 'building' | 'action' };

// Longest spellings first so that 宠物园 wins over 宠物, 保护点数 over 保护点, etc.
const WORDS: Array<[RegExp, Kw]> = [
  [/保护点数|保护点|保护(?=\s*\+)/, { kind: 'ico', ico: 'conservation' }],
  [/声望/, { kind: 'ico', ico: 'reputation' }],
  [/魅力/, { kind: 'ico', ico: 'appeal' }],
  [/金币|(?<=[\dX]\s?)金(?![色牌])/, { kind: 'ico', ico: 'money' }],
  [/X\s?标记/, { kind: 'ico', ico: 'xtoken' }],
  [/协会事务员|事务员/, { kind: 'ico', ico: 'worker' }],
  [/休息标记|中场休息/, { kind: 'ico', ico: 'break' }],
  [/研究|科研/, { kind: 'ico', ico: 'science' }],
  [/售货亭|贩售亭|贩卖亭|休憩亭|宠物园|爬行馆|大型鸟舍|特殊饲养区|标准围栏|围栏/, { kind: 'chip', tone: 'building' }],
  [/灵长类|灵长/, { kind: 'ico', ico: 'primate' }],
  [/鸟类/, { kind: 'ico', ico: 'bird' }],
  [/食草类|食草|草食/, { kind: 'ico', ico: 'herbivore' }],
  [/食肉类|食肉/, { kind: 'ico', ico: 'predator' }],
  [/爬行类|爬行/, { kind: 'ico', ico: 'reptile' }],
  [/熊类/, { kind: 'ico', ico: 'bear' }],
  [/宠物/, { kind: 'ico', ico: 'pet' }],
  [/岩石/, { kind: 'ico', ico: 'rock' }],
  [/水域/, { kind: 'ico', ico: 'water' }],
  [/非洲/, { kind: 'cont', cont: 'africa' }],
  [/美洲/, { kind: 'cont', cont: 'americas' }],
  [/亚洲/, { kind: 'cont', cont: 'asia' }],
  [/澳洲/, { kind: 'cont', cont: 'australia' }],
  [/欧洲/, { kind: 'cont', cont: 'europe' }],
  [/[「“"](?:抽牌|建造|动物|协会|赞助)[」”"]/, { kind: 'chip', tone: 'action' }],
];

const ALL = new RegExp(WORDS.map(([re]) => `(${re.source})`).join('|'), 'g');

function tidy(text: string): string {
  // The card data pads keywords with spaces ("打出 欧洲 动物 。"); drop the padding next to CJK.
  return text
    .replace(/\s+([。，、；：）)」])/g, '$1')
    .replace(/([（(「：，])\s+/g, '$1')
    .replace(/([一-鿿])\s+([一-鿿])/g, '$1$2');
}

function render(word: string, kw: Kw, key: number): ReactNode {
  if (kw.kind === 'ico') {
    return (
      <span key={key} className="ark-kw" data-ico={kw.ico}>
        <ArkIco name={kw.ico} size={15} label={word} />
        {word}
      </span>
    );
  }
  if (kw.kind === 'cont') {
    const m = ICON_META[kw.cont];
    return (
      <span key={key} className="ark-kw-cont">
        <ArkArtImg srcs={ARK_PARTNER_ZOO_SHAPE[kw.cont]} alt="" className="ark-cont-shape" />
        <span className="ark-cont-name" style={{ background: m.bg, color: m.fg }}>
          {word}
        </span>
      </span>
    );
  }
  return (
    <span key={key} className="ark-kw-chip" data-tone={kw.tone}>
      {kw.tone === 'action' ? word.slice(1, -1) : word}
    </span>
  );
}

export function ArkRichText({ text }: { text: string }) {
  const src = tidy(text);
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of src.matchAll(ALL)) {
    const at = m.index ?? 0;
    if (at > last) out.push(<Fragment key={key++}>{src.slice(last, at)}</Fragment>);
    const group = m.slice(1).findIndex((g) => g !== undefined);
    out.push(render(m[0], WORDS[group][1], key++));
    last = at + m[0].length;
  }
  if (last < src.length) out.push(<Fragment key={key++}>{src.slice(last)}</Fragment>);
  return <>{out}</>;
}
