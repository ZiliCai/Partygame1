import { Fragment, type ReactNode } from 'react';
import { keepWords, lastWord } from '../lib/keepWords';

/**
 * Rule / card / skill text with the game's own words marked up: a word that has an icon gets
 * icon + word on a tinted chip, any other listed word gets a plain coloured chip.
 *
 * Chips are inline-blocks at the sentence's own font size, sitting on its baseline (styles in
 * index.css, `.pg-rt*`), so the word inside a chip stays level with the words around it.
 * Icons are sized in em, so the same terms work in 11px card text and 14px popups.
 */
export interface RuleTerm {
  /** Plain words (longest match wins) or a regular expression without capture groups. */
  match: string | readonly string[] | RegExp;
  /** Icon drawn before the word; give it any size, the chip scales it to the text. */
  icon?: ReactNode;
  /** Chip colours; omitted → neutral tint. */
  bg?: string;
  fg?: string;
  /** Show something other than the matched text (e.g. drop brackets). */
  label?: (word: string) => string;
  /** Icon only, no word (for words the icon says unambiguously, like a coin after a number). */
  iconOnly?: boolean;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function source(t: RuleTerm): string {
  if (t.match instanceof RegExp) return t.match.source;
  const words = (typeof t.match === 'string' ? [t.match] : [...t.match]).sort((a, b) => b.length - a.length);
  return words.map(esc).join('|');
}

const cache = new WeakMap<readonly RuleTerm[], RegExp>();
function compile(terms: readonly RuleTerm[]): RegExp {
  let re = cache.get(terms);
  if (!re) {
    re = new RegExp(terms.map((t) => `(${source(t)})`).join('|'), 'g');
    cache.set(terms, re);
  }
  return re;
}

/** Drop the spaces data files put around keywords between two CJK characters. */
function tidy(text: string): string {
  return text.replace(/([一-鿿])[ \t]+(?=[一-鿿])/g, '$1');
}

export function RuleChip({ term, word }: { term: RuleTerm; word: string }) {
  const style = term.bg ? { background: term.bg, color: term.fg } : undefined;
  return (
    <span className="pg-rt" data-icon={term.icon ? '' : undefined} data-only={term.iconOnly || undefined} style={style} title={word}>
      {term.icon && <span className="pg-rt-ico">{term.icon}</span>}
      {!term.iconOnly && (term.label ? term.label(word) : word)}
    </span>
  );
}

/**
 * `keep` keeps Chinese words whole across line breaks (see keepWords), and holds a number to the chip
 * beside it, so 「损失 2 士气」 never leaves the 2 at the end of a line.
 */
export function RuleText({ text, terms, keep = false }: { text: string; terms: readonly RuleTerm[]; keep?: boolean }) {
  const plain = (s: string, before: boolean, after: boolean) => {
    if (!keep) return s;
    if (after) s = s.replace(/(\d) $/, '$1 ');
    if (before) s = s.replace(/^ (?=[+−-]?\d)/, ' ');
    return keepWords(s);
  };
  if (!terms.length) return <>{plain(text, false, false)}</>;
  const src = tidy(text);
  const re = compile(terms);
  const out: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of src.matchAll(re)) {
    const at = m.index ?? 0;
    if (!m[0]) continue;
    const i = m.slice(1).findIndex((g) => g !== undefined);
    const chip = <RuleChip key={key++} term={terms[i]} word={m[0]} />;
    const [head, tail] = keep ? lastWord(src.slice(last, at)) : [src.slice(last, at), ''];
    if (head) out.push(<Fragment key={key++}>{plain(head, last > 0, true)}</Fragment>);
    out.push(tail ? <span className="pg-kw" key={key++}>{tail}{chip}</span> : chip);
    last = at + m[0].length;
  }
  if (last < src.length) out.push(<Fragment key={key++}>{plain(src.slice(last), last > 0, false)}</Fragment>);
  return <>{out}</>;
}
