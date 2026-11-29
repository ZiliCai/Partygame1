const MAX_DEPTH = 6;
const MAX_NODES = 400;
const MAX_STRING = 200;
const MAX_NUMBER = 1_000_000;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Client data (game actions, room configs) must be small plain JSON with integer numbers.
 * Engines check the rules; this keeps NaN, fractions, huge arrays and prototype keys away from them.
 */
export function isPlainPayload(value: unknown): boolean {
  let nodes = 0;
  const visit = (v: unknown, depth: number): boolean => {
    nodes += 1;
    if (nodes > MAX_NODES || depth > MAX_DEPTH) return false;
    if (v === null || v === undefined || typeof v === 'boolean') return true;
    if (typeof v === 'number') return Number.isInteger(v) && Math.abs(v) <= MAX_NUMBER;
    if (typeof v === 'string') return v.length <= MAX_STRING;
    if (Array.isArray(v)) return v.every((x) => visit(x, depth + 1));
    if (typeof v !== 'object') return false;
    const proto = Object.getPrototypeOf(v) as unknown;
    if (proto !== Object.prototype && proto !== null) return false; // Buffers, dates, class instances
    return Object.keys(v).every((k) => !UNSAFE_KEYS.has(k) && visit((v as Record<string, unknown>)[k], depth + 1));
  };
  return visit(value, 0);
}

export const NICKNAME_MAX = 16;

/** Names that could pass for the site itself. */
const IMPERSONATION = ['管理员', '系统消息', '官方', '客服', 'admin', 'administrator', 'moderator', 'partygame'];
/** Links and contact details: everyone at a table sees nicknames, so keep them from becoming ads. */
const CONTACT = [/https?:/i, /www\./i, /\.(com|cn|net|org|top|xyz|vip|cc|io)(?![a-z])/i, /[微薇威]信|加[vVqQ微薇]|[qQ]群|扣扣/, /\d{7,}/];

export interface NicknameRules {
  /** Extra blocked words, lower case. */
  blocked: readonly string[];
}

/** Control, private-use, surrogate, zero-width and bidi characters (built from a string: some end a regex literal). */
const HIDDEN_CHARS = new RegExp(
  '[\\p{Cc}\\p{Cs}\\p{Co}\\u00AD\\u061C\\u180E\\u200B\\u200E\\u200F\\u2028-\\u202E\\u2060-\\u206F\\uFEFF]',
  'gu',
);

/** Normalizes a nickname; throws a message for the player when it is not allowed. Empty stays empty. */
export function cleanNickname(raw: unknown, rules: NicknameRules = { blocked: [] }): string {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') throw new Error('昵称格式不对');
  const text = raw
    .slice(0, 200)
    .normalize('NFKC')
    // Hidden characters can disguise a name or break layouts. Joiners (U+200C/D) stay for emoji.
    .replace(HIDDEN_CHARS, '')
    // Stacked combining marks ("zalgo") spill over neighbouring lines.
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  // Cut by code point so an emoji is never split in half.
  const name = [...text].slice(0, NICKNAME_MAX).join('').trim();
  if (name && !/[\p{L}\p{N}\p{S}\p{P}]/u.test(name)) throw new Error('昵称里要有能看见的字');
  const flat = name.toLowerCase().replace(/[\s._\-*]/g, '');
  if (IMPERSONATION.some((w) => flat.includes(w))) throw new Error('这个昵称容易让人误会，换一个吧');
  if (CONTACT.some((re) => re.test(name))) throw new Error('昵称里不能放链接或联系方式');
  if (rules.blocked.some((w) => w && flat.includes(w))) throw new Error('昵称里有不合适的词，换一个吧');
  return name;
}

/** Free text spoken at the table (Avalon). Hidden characters go; blocked words are refused. */
export function cleanSpeech(raw: string, max: number, rules: NicknameRules = { blocked: [] }): string {
  const text = [...raw.slice(0, 200).normalize('NFC').replace(HIDDEN_CHARS, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()]
    .slice(0, max)
    .join('');
  const flat = text.toLowerCase().replace(/[\s._\-*]/g, '');
  if (rules.blocked.some((w) => w && flat.includes(w))) throw new Error('这句话里有不合适的词，换个说法吧');
  return text;
}

const RESERVED_USERNAMES = new Set(['admin', 'administrator', 'root', 'system', 'moderator', 'support', 'official', 'partygame']);

export function cleanUsername(raw: unknown): string {
  const username = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new Error('用户名需为 3~20 位字母、数字或下划线');
  if (RESERVED_USERNAMES.has(username)) throw new Error('这个用户名不能用，换一个吧');
  return username;
}

export function checkPassword(raw: unknown): string {
  if (typeof raw !== 'string' || raw.length < 8 || raw.length > 64) throw new Error('密码长度需在 8~64 位之间');
  return raw;
}
