import { CN_CONCEPT_BY_ID, CN_CONCEPT_BY_WORD, CN_CONCEPTS, CN_WORD_TAGS } from './words.js';

export const CN_BOARD_SIZE = 25;
export const CN_EVENTS_MAX = 40;
export const CN_LOG_MAX = 30;

export function cnNormalizeClueWord(raw: string): string {
  return raw.trim();
}

export function cnValidateClueWord(
  rawWord: string,
  cards: ReadonlyArray<{ word: string; revealed: boolean }>,
): string | null {
  const word = cnNormalizeClueWord(rawWord);
  if (!word) return '请输入 1 个关联词作为暗号';
  if (word.length > 16) return '暗号最多只能有 16 个字';
  if (/\s/.test(word)) return '暗号只能是单个词，不能包含空格';

  const lower = word.toLowerCase();
  for (const card of cards) {
    if (card.revealed) continue;
    const cardLower = card.word.toLowerCase();
    if (lower === cardLower) return `暗号不能与桌面未翻开词卡「${card.word}」完全相同`;
    if (lower.includes(cardLower) || cardLower.includes(lower)) {
      return `暗号不能包含或被包含于未翻开词卡「${card.word}」`;
    }
  }
  return null;
}

const FUNCTION_CHARS = new Set(['之', '的', '与', '和', '子', '车', '人', '球', '牌', '台', '馆', '山', '海', '大', '小']);

/**
 * Computes semantic affinity between any clue word and a board card word.
 * Supports both curated CN_CONCEPTS and arbitrary human-entered Chinese clue words.
 */
export function cnClueWordAffinity(clueRaw: string, cardWord: string): number {
  const clue = cnNormalizeClueWord(clueRaw);
  if (!clue || !cardWord) return 0;

  const tags = CN_WORD_TAGS.get(cardWord);
  if (!tags || tags.length === 0) return 0;

  let score = 0;

  // 1. Direct concept match.
  const exactConcept = CN_CONCEPT_BY_WORD.get(clue);
  if (exactConcept && tags.includes(exactConcept.id)) {
    score += 3.2;
  }

  // 2. Alias / concept substring overlap.
  for (const tagId of tags) {
    const concept = CN_CONCEPT_BY_ID.get(tagId);
    if (!concept) continue;
    if (concept.word !== clue && (concept.word.includes(clue) || clue.includes(concept.word))) {
      score += 2.2;
      continue;
    }
    let matchedAlias = false;
    for (const alias of concept.aliases) {
      if (alias === clue) {
        score += 2.6;
        matchedAlias = true;
        break;
      }
      if (alias.includes(clue) || clue.includes(alias)) {
        score += 1.6;
        matchedAlias = true;
        break;
      }
    }
    if (!matchedAlias) {
      // 3. Shared meaningful CJK character with concept word or aliases.
      let charMatch = 0;
      for (const ch of clue) {
        if (FUNCTION_CHARS.has(ch)) continue;
        if (concept.word.includes(ch) || concept.aliases.some((a) => a.includes(ch))) {
          charMatch += 1;
        }
      }
      if (charMatch > 0) {
        score += Math.min(1.1, charMatch * 0.55);
      }
    }
  }

  // 4. Clue itself is in CN_WORDS -> check shared semantic tags.
  const clueTags = CN_WORD_TAGS.get(clue);
  if (clueTags) {
    let shared = 0;
    for (const t of clueTags) {
      if (tags.includes(t)) shared += 1;
    }
    score += shared * 1.45;
  }

  // 5. Fallback concept scan for partial string matches.
  if (score === 0) {
    for (const concept of CN_CONCEPTS) {
      if (!tags.includes(concept.id)) continue;
      if (clue.includes(concept.word)) score += 1.8;
    }
  }

  return score;
}
