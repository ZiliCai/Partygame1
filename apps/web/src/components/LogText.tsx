import { Fragment, useMemo, type ReactNode } from 'react';

/**
 * One look for every game's log: player names and game items stand out the same way everywhere.
 * Names get `.pg-log-name` (tinted with the seat colour when the game has one), items `.pg-log-item`.
 */
export interface LogName {
  name: string;
  color?: string;
}

export type LogMarker = (text: string) => ReactNode;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function makeLogMarker(
  names: readonly LogName[], terms: readonly string[] = [], renderText?: (text: string) => ReactNode,
): LogMarker {
  const nameMap = new Map<string, LogName>();
  for (const n of names) if (n.name.trim()) nameMap.set(n.name, n);
  const termSet = new Set(terms.filter((t) => t.trim() && !nameMap.has(t)));
  // Longest first, so 「干粮」 never splits 「一份干粮包」 and a long nickname wins over a short one inside it.
  const tokens = [...nameMap.keys(), ...termSet].sort((a, b) => b.length - a.length);
  // Anything an engine already set off in 【】 or 「」 is an item too; the brackets are dropped.
  const re = new RegExp(['【[^】]{1,24}】', '「[^」]{1,24}」', ...tokens.map(escape)].join('|'), 'g');
  // Only decorate the text between existing markers. Never split a name into rule terms.
  const plain = (text: string, at: number) => renderText ? <Fragment key={at}>{renderText(text)}</Fragment> : text;
  return (text) => {
    const out: ReactNode[] = [];
    let last = 0;
    for (const m of text.matchAll(re)) {
      const at = m.index ?? 0;
      if (at > last) out.push(plain(text.slice(last, at), last));
      const bracketed = /^[【「]/.test(m[0]);
      const name = bracketed ? undefined : nameMap.get(m[0]);
      out.push(
        name ? (
          <span key={at} className="pg-log-name" style={name.color ? ({ ['--pg-name' as string]: name.color }) : undefined}>
            {m[0]}
          </span>
        ) : (
          <span key={at} className="pg-log-item">{bracketed ? m[0].slice(1, -1) : m[0]}</span>
        ),
      );
      last = at + m[0].length;
    }
    if (last === 0) return plain(text, 0);
    if (last < text.length) out.push(plain(text.slice(last), last));
    return <>{out}</>;
  };
}

/** Memoised marker; pass the seats' names and the game's item vocabulary. */
export function useLogMarker(names: readonly LogName[], terms: readonly string[] = []): LogMarker {
  const key = JSON.stringify([names, terms]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => makeLogMarker(names, terms), [key]);
}

export function LogText({ text, mark }: { text: string; mark: LogMarker }) {
  return <>{mark(text)}</>;
}

/** A single log line with names and items marked; use where a hook in the parent is awkward. */
export function MarkedLog({ text, names, terms = [] }: { text: string; names: readonly LogName[]; terms?: readonly string[] }) {
  const mark = useLogMarker(names, terms);
  return <>{mark(text)}</>;
}
