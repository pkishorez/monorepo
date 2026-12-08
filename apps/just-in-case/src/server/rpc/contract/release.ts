import type { WaitDays } from './records.ts';

export const DAY = 24 * 60 * 60 * 1000;

export const opensAt = ({
  lastSeen,
  waitDays,
}: {
  readonly lastSeen: number;
  readonly waitDays: WaitDays;
}) => lastSeen + waitDays * DAY;

export const isOpen = (
  pulse: { readonly lastSeen: number; readonly waitDays: WaitDays },
  now: number,
) => now >= opensAt(pulse);
