import { WebPlugin } from '@capacitor/core';
import type {
  HapticsPlugin,
  ImpactStyle,
  NotificationType,
} from '../../contract/index.ts';

/**
 * The Haptics plugin in a browser: the Vibration API, which only
 * Android's browsers have. Each kind of feedback is a short pattern of
 * buzzes; where the browser has no vibration it does nothing, and the
 * service never offers it there.
 */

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

/** Whether the browser can vibrate the device. */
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
