import { createContext, useContext } from 'react';
import type { PartyAction, RoomSeat, RoomState } from '@partygame/shared';
export type Panel =
  | 'report'
  | 'choose'
  | 'invite'
  | 'guide'
  | 'leave'
  | 'social'
  | 'appearance'
  | 'rules'
  | 'more'
  | { player: string }
  | null;
export type SendCommand = (fn: () => Promise<unknown>) => Promise<void>;
export type PartyContextValue = {
  room: RoomState;
  me: RoomSeat | null;
  open: (panel: Panel) => void;
  act: (a: PartyAction) => Promise<boolean>;
  command: SendCommand;
  notify: (msg: string) => void;
};
export const PartyContext = createContext<PartyContextValue | null>(null);
export function useParty() {
  const ctx = useContext(PartyContext);
  if (!ctx) throw new Error('聚会未连接');
  return ctx;
}
