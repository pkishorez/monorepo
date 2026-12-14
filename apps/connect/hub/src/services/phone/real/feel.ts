import type { Effect } from 'effect';
import type { Touch } from '@kestack/connect-protocol/frame';
import type { HapticsSupport } from '@kestack/plugin-haptics';

export type Feel = (touch: Touch) => Effect.Effect<void>;

const BUZZ: Record<Touch, number> = {
  tick: 40,
  tap: 45,
  snap: 55,
  success: 60,
  warning: 90,
  failure: 140,
};

export const feelOver = (support: HapticsSupport): Feel | null => {
  switch (support._tag) {
    case 'Unavailable':
      return null;
    case 'VibrateOnly':
      return (touch) => support.vibrate(BUZZ[touch]);
    case 'Feedback':
      return (touch) => {
        switch (touch) {
          case 'tick':
            return support.selection;
          case 'tap':
            return support.impact('light');
          case 'snap':
            return support.impact('medium');
          case 'success':
            return support.notification('success');
          case 'warning':
            return support.notification('warning');
          case 'failure':
            return support.notification('error');
        }
      };
  }
};
