import { useEffect, useRef, useState } from 'react';
import { Timer } from 'lucide-react';
import { useParty } from './partyContext';
import { feedback } from './Social';

export function TurnClock({ compact = false }: { compact?: boolean }) {
  const { room } = useParty();
  const clock = room.turnClock;
  const [t, setT] = useState(0);
  const reminded = useRef(false);
  useEffect(() => {
    setT(0);
    if (!clock) {
      reminded.current = false;
      return;
    }
    if (clock.reminderInMs && clock.reminderInMs > 0) reminded.current = false;
    if (clock.idleInMs === undefined && clock.reminderInMs === undefined) return;
    const start = Date.now();
    const tick = window.setInterval(() => setT(Date.now() - start), 1000);
    return () => clearInterval(tick);
  }, [clock]);
  const remind = clock?.reminderInMs !== undefined && clock.reminderInMs <= t;
  useEffect(() => {
    if (remind && !reminded.current) {
      feedback([20, 30, 20]);
      reminded.current = true;
    }
  }, [remind]);
  if (!clock || room.status !== 'playing') return null;
  const beforeIdle = clock.idleInMs !== undefined ? Math.ceil((clock.idleInMs - t) / 1000) : null;
  const urgent = beforeIdle !== null && beforeIdle <= 30;
  const description = urgent
    ? beforeIdle! > 0
      ? beforeIdle + ' 秒后电脑代走'
      : '等待电脑代走'
    : remind
      ? '该行动啦'
      : clock.reminderInMs !== undefined
        ? '提醒倒计时 ' + Math.ceil((clock.reminderInMs - t) / 1000) + ' 秒'
        : beforeIdle !== null
          ? '代走倒计时 ' + Math.floor(beforeIdle / 60) + ':' + String(beforeIdle % 60).padStart(2, '0')
          : '';
  if (compact && !description) return null;
  return (
    <span className={'turn-clock' + (urgent || remind ? ' urgent' : '') + (compact ? ' compact' : '')}>
      {!compact && <b>轮到你了</b>}
      {description && (
        <>
          <Timer size={14} />
          {description}
        </>
      )}
    </span>
  );
}
