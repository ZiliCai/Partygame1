import { useEffect, useMemo, useRef, useState } from 'react';
import type { LudoState } from '@partygame/shared';
import { buildTransition, sampleTracks, type SoundCue, type Transition } from '../lib/ludoAnimation';
import { sound } from '../lib/sound';

interface ActiveTransition extends Transition {
  from: LudoState;
  startedAt: number;
  speed: number;
}

export interface LudoPlayback {
  /** The state the board should show (lags behind the server while animating). */
  shown: LudoState;
  /** True while an animation is playing or more states are waiting to be played. */
  busy: boolean;
  /** Milliseconds into the current transition (0 when idle). */
  t: number;
  active: ActiveTransition | null;
  overrides: ReturnType<typeof sampleTracks>;
  dice: { value: number | null; rolling: boolean; rollKey: number };
}

const MAX_BACKLOG = 4;

function playCue(cue: SoundCue) {
  switch (cue) {
    case 'dice':
      sound.playDice();
      break;
    case 'diceHit':
      sound.playDiceHit();
      break;
    case 'step':
      sound.playStep();
      break;
    case 'takeoff':
    case 'jump':
    case 'flight':
      sound.playFlight();
      break;
    case 'capture':
      sound.playCapture();
      break;
    case 'finish':
      sound.playMove();
      break;
  }
}

/**
 * Plays server states one after another with piece animations in between.
 * States that arrive while an animation runs are queued; a long backlog plays faster,
 * and a very long one (e.g. after the tab was in the background) snaps to the latest.
 */
export function useLudoPlayback(latest: LudoState): LudoPlayback {
  const [shown, setShown] = useState<LudoState>(latest);
  const [active, setActive] = useState<ActiveTransition | null>(null);
  const [now, setNow] = useState(0);
  const [rollKey, setRollKey] = useState(0);
  const queueRef = useRef<LudoState[]>([]);
  const lastSeenRef = useRef<LudoState>(latest);
  const shownRef = useRef<LudoState>(latest);
  const activeRef = useRef<ActiveTransition | null>(null);
  const playedCuesRef = useRef(0);

  const startNext = () => {
    while (queueRef.current.length > 0 && !activeRef.current) {
      if (queueRef.current.length > MAX_BACKLOG) {
        const last = queueRef.current[queueRef.current.length - 1];
        queueRef.current = [];
        shownRef.current = last;
        setShown(last);
        return;
      }
      const next = queueRef.current.shift()!;
      const tr = buildTransition(shownRef.current, next);
      if (!tr || tr.duration <= 0) {
        shownRef.current = next;
        setShown(next);
        continue;
      }
      const at: ActiveTransition = {
        ...tr,
        from: shownRef.current,
        startedAt: performance.now(),
        speed: queueRef.current.length >= 2 ? 1.8 : 1,
      };
      playedCuesRef.current = 0;
      activeRef.current = at;
      setActive(at);
      setNow(0);
      if (tr.dice) setRollKey((k) => k + 1);
    }
  };

  // Enqueue every new server state.
  useEffect(() => {
    if (latest === lastSeenRef.current) return;
    lastSeenRef.current = latest;
    queueRef.current.push(latest);
    startNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest]);

  // Animation clock.
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      const cur = activeRef.current;
      if (!cur) return;
      const t = (performance.now() - cur.startedAt) * cur.speed;
      while (playedCuesRef.current < cur.sounds.length && cur.sounds[playedCuesRef.current].t <= t) {
        playCue(cur.sounds[playedCuesRef.current].cue);
        playedCuesRef.current += 1;
      }
      if (t >= cur.duration) {
        activeRef.current = null;
        shownRef.current = cur.to;
        setShown(cur.to);
        setActive(null);
        setNow(0);
        startNext();
        return;
      }
      setNow(t);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const overrides = useMemo(
    () => (active ? sampleTracks(active.tracks, now) : new Map()),
    [active, now],
  );

  const rolling = Boolean(active?.dice && now < active.dice.t1);
  const diceValue = active?.dice ? active.dice.value : shown.lastRoll;

  return {
    shown: active ? (active.dice && now >= active.dice.t1 ? withRoll(active.from, active.dice.value) : active.from) : shown,
    busy: Boolean(active) || queueRef.current.length > 0 || latest !== shownRef.current,
    t: now,
    active,
    overrides,
    dice: { value: diceValue, rolling, rollKey },
  };
}

function withRoll(state: LudoState, roll: number): LudoState {
  return state.lastRoll === roll ? state : { ...state, lastRoll: roll };
}
