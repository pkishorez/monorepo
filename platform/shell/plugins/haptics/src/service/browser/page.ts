import { WebPlugin } from '@capacitor/core';
import type {
  HapticsPlugin,
  ImpactStyle,
  NotificationType,
} from '../../contract/index.ts';

const IMPACT: Record<ImpactStyle, number> = {
  LIGHT: 10,
  MEDIUM: 20,
  HEAVY: 40,
};

const NOTIFICATION: Record<NotificationType, ReadonlyArray<number>> = {
  SUCCESS: [15, 60, 25],
  WARNING: [30, 80, 30],
  ERROR: [40, 60, 40, 60, 40],
};

export const canVibrate = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

const buzz = (pattern: number | ReadonlyArray<number>) => {
  if (canVibrate()) navigator.vibrate(pattern as number | number[]);
  return Promise.resolve();
};

export class HapticsWeb extends WebPlugin implements HapticsPlugin {
  impact({ style }: { style: ImpactStyle }) {
    return buzz(IMPACT[style]);
  }

  notification({ type }: { type: NotificationType }) {
    return buzz(NOTIFICATION[type]);
  }

  vibrate({ duration }: { duration: number }) {
    return buzz(duration);
  }

  selectionStart() {
    return Promise.resolve();
  }

  selectionChanged() {
    return buzz(5);
  }

  selectionEnd() {
    return Promise.resolve();
  }
}
