import { BOT_LEVEL_NAMES, type BotLevel } from '@partygame/shared';

const SRC = '/assets/ai/mark.webp';
const SRC_2X = '/assets/ai/mark@2x.webp';

/** The painted mark that tells a computer player apart from people, shown next to its name or face. */
export function AiMark({ size = 14, className = '', title = 'AI 玩家' }: { size?: number; className?: string; title?: string }) {
  return (
    <img
      src={SRC}
      srcSet={`${SRC} 1x, ${SRC_2X} 2x`}
      width={size}
      height={size}
      alt={title}
      title={title}
      draggable={false}
      className={`inline-block shrink-0 align-[-0.15em] select-none ${className}`}
    />
  );
}

/** Mark plus difficulty name, e.g. on a room seat. `level` omitted shows the mark alone in the chip. */
export function AiLevelChip({ level, dark = false, className = '' }: { level?: BotLevel; dark?: boolean; className?: string }) {
  return (
    <span className={`ai-chip ${dark ? 'ai-chip-dark' : ''} ${className}`}>
      <AiMark size={13} />
      {level && <span>{BOT_LEVEL_NAMES[level]}</span>}
    </span>
  );
}
