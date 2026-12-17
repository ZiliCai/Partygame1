import { Fragment, type ReactNode } from 'react';

/**
 * Chinese text on a narrow phone otherwise breaks wherever a line runs out: 「裁/决」, 「两地生/活」,
 * 「至少 / 5」. Each word of two or more characters goes in a no-wrap span, so a line can still end
 * between any two words but never inside one. A number stays with the words on either side of it.
 *
 * Plain text is returned unchanged where the browser has no word segmenter.
 */
const HAN = /[㐀-鿿豈-﫿]/;
const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
  ? new Intl.Segmenter('zh-Hans', { granularity: 'word' })
  : null;

/** A number keeps the word before and after it: 至少 5、损失 2 士气、1 小时、+6 声望. */
export function glueNumbers(text: string): string {
  return text
    .replace(/([㐀-鿿]) (?=[+−-]?\d)/g, '$1 ')
    .replace(/(\d) (?=[㐀-鿿])/g, '$1 ');
}

const NUMERAL = /^[一二两三四五六七八九十几半每这那哪首末]$/;
const MEASURE = /^[个只张本把杯份枚幅位节条间座颗封件块次天年夜轮站班幕段格拍层页句声步口盏顶双对场阵串片道扇根支]$/;

const PAUSE = /^[，。、；：！？」』）…—]/;

type Run = string | { word: string };
const cache = new Map<string, Run[]>();

function runs(text: string): Run[] {
  const hit = cache.get(text);
  if (hit) return hit;
  const parts: { segment: string; isWordLike?: boolean }[] = [];
  for (const { segment, isWordLike } of segmenter!.segment(glueNumbers(text))) {
    const prev = parts.at(-1);
    const single = isWordLike && segment.length === 1 && HAN.test(segment);
    // The dictionary leaves 「两|盏|灯」 in pieces: a count and its measure word go together.
    if (prev && NUMERAL.test(prev.segment) && single && MEASURE.test(segment)) {
      prev.segment += segment;
      prev.isWordLike = true;
    } else parts.push({ segment, isWordLike });
  }
  // Words it does not know (星帆、口信、火种) come back as single characters. A lone character just
  // before a comma or full stop takes the one before it along, so 「帆，」 never opens a line.
  for (let i = parts.length - 1; i > 0; i--) {
    const [prev, cur, next] = [parts[i - 1], parts[i], parts[i + 1]];
    const lone = (p: typeof cur) => p.isWordLike && p.segment.length === 1 && HAN.test(p.segment);
    if (lone(cur) && lone(prev) && (!next || PAUSE.test(next.segment))) {
      prev.segment += cur.segment;
      parts.splice(i, 1);
    }
  }
  const out: Run[] = [];
  let plain = '';
  for (const { segment, isWordLike } of parts) {
    // Six characters is the longest a dictionary word gets; anything longer may as well wrap.
    if (isWordLike && segment.length > 1 && segment.length <= 6 && HAN.test(segment)) {
      if (plain) out.push(plain);
      plain = '';
      out.push({ word: segment });
    } else plain += segment;
  }
  if (plain) out.push(plain);
  if (cache.size > 1000) cache.clear();
  cache.set(text, out);
  return out;
}

export function keepWords(text: string): ReactNode {
  if (!segmenter || !HAN.test(text)) return text;
  return runs(text).map((r, i) => typeof r === 'string'
    ? <Fragment key={i}>{r}</Fragment>
    : <span className="pg-kw" key={i}>{r.word}</span>);
}

/**
 * Splits off the word a following chip should travel with, so a chip never sits alone on the last
 * line: 「对方的 / 回忆。」 becomes 「对方 / 的回忆。」. The tail is '' when the text does not end in Chinese.
 */
export function lastWord(text: string): [string, string] {
  if (!segmenter || !HAN.test(text.at(-1) ?? '')) return [text, ''];
  const parts = [...segmenter.segment(text)];
  const tail = parts.at(-1)!;
  const word = tail.segment.length <= 4 ? tail.segment : tail.segment.slice(-1);
  return [text.slice(0, text.length - word.length), word];
}
