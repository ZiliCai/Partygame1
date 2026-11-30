import type { MonoCardEffect } from '../types.js';

export const cash = (delta: number): MonoCardEffect => ({ type: 'cash', delta });
export const move = (target: number, collectGo = true): MonoCardEffect => ({ type: 'move', target, collectGo });
export const repairs = (houseCost: number, hotelCost: number): MonoCardEffect => ({ type: 'repairs', houseCost, hotelCost });
export const bailCard: MonoCardEffect = { type: 'bail_card' };
export const goToJail: MonoCardEffect = { type: 'go_jail' };
export const doubleStation: MonoCardEffect = { type: 'nearest_station', double: true };
