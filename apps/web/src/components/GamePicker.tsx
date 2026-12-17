import { useEffect, useState } from 'react';
import { Dices } from 'lucide-react';
import type { GameCatalogEntry } from '@partygame/shared';
import { sound } from '../lib/sound';
import { coverOf } from './GameCoverArt';
import { GameIntro } from './club/GameIntro';
import { Sheet } from './club/Sheet';

/** The lobby already knows the player count and filters. Keep that pool intact for every reroll. */
export function GamePicker({
  pool,
  busy,
  close,
  launch,
}: {
  pool: GameCatalogEntry[];
  busy: boolean;
  close: () => void;
  launch: (g: GameCatalogEntry, practice: boolean) => void;
}) {
  const [result, setResult] = useState<GameCatalogEntry>();
  const [shown, setShown] = useState(pool[0]);
  const [round, setRound] = useState(0);
  useEffect(() => {
    if (!pool.length) return;
    const options = pool.filter((g) => g.id !== result?.id);
    const final = options[Math.floor(Math.random() * options.length)] ?? pool[0];
    if (pool.length === 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setResult(final);
      return;
    }
    const first = Math.floor(Math.random() * pool.length);
    setResult(undefined);
    setShown(pool[first]);
    const times = [100, 210, 350, 510, 710, 950];
    const timers = times.map((delay, index) =>
      window.setTimeout(() => {
        if (index === times.length - 1) {
          setResult(final);
          sound.playStep();
        } else setShown(pool[(first + index + 1) % pool.length]);
      }, delay),
    );
    return () => timers.forEach((t) => clearTimeout(t));
  }, [pool, round]);
  if (!shown) return null;
  if (result)
    return (
      <GameIntro
        game={result}
        close={close}
        launch={(practice) => launch(result, practice)}
        busy={busy}
        reroll={
          pool.length > 1
            ? () => {
                sound.unlock();
                sound.playDice();
                setRound((n) => n + 1);
              }
            : undefined
        }
      />
    );
  return (
    <Sheet title="帮我选一款" onClose={close}>
      <img src={coverOf(shown.id).src} alt="" className="w-full aspect-[2.4] rounded-2xl object-cover" />
      <p className="flex items-center justify-center gap-2 py-6 font-extrabold" role="status">
        <Dices size={22} />从 {pool.length} 款合适的游戏里抽一款…
      </p>
    </Sheet>
  );
}
