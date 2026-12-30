/**
 * Every moment a person is told of, each one name for how it looks, feels
 * and sounds.
 *
 * `press`: a button was tapped. `change`: a new value, or a picked option.
 * `open`: a dialog, a menu or the like came up. `pass`: a finger crossed the
 * point where letting go will act. `sent`: what they wrote is on its way.
 * `notice`: a message showed up. `done`: it went well. `ask`: it needs them.
 * `fail`: it went wrong.
 */
export const MOMENTS = [
  'press',
  'change',
  'open',
  'pass',
  'sent',
  'notice',
  'done',
  'ask',
  'fail',
] as const;

export type Moment = (typeof MOMENTS)[number];

/** `light` for a secondary touch, `firm` for a primary one, and how it went. */
export type HapticName = 'light' | 'firm' | 'success' | 'warning' | 'error';

/** How a control of the app's own choice feels: `none` is not felt at all. */
export type TouchHaptic = 'light' | 'firm' | 'none';

const FELT_AS: Record<Moment, HapticName> = {
  press: 'firm',
  change: 'light',
  open: 'firm',
  pass: 'light',
  sent: 'firm',
  notice: 'light',
  done: 'success',
  ask: 'warning',
  fail: 'error',
};

const ONE_TOUCH_MS = 150;

const emitter = <T>() => {
  const listeners = new Set<(said: T) => void>();
  return {
    say: (said: T): void => {
      for (const listener of listeners) listener(said);
    },
    on: (listener: (said: T) => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};

const moments = emitter<Moment>();
const haptics = emitter<HapticName>();

let touchedAt = Number.NEGATIVE_INFINITY;

/** Calls `listener` at every moment, for the app's sounds. */
export const onFeedback = moments.on;

/**
 * Calls `listener` with every haptic to play, for the one place that plays them.
 *
 * One touch is one haptic: a button that also opens a drawer is told once.
 */
export const onHaptic = haptics.on;

/**
 * Says that a moment has come.
 *
 * The components say all but `sent` and `ask` themselves. `haptic` makes this
 * one feel different, or not at all.
 */
export const feedback = (
  moment: Moment,
  haptic: TouchHaptic | HapticName = FELT_AS[moment],
): void => {
  moments.say(moment);
  if (haptic === 'light' || haptic === 'firm' || haptic === 'none') {
    const now = performance.now();
    if (now - touchedAt < ONE_TOUCH_MS) return;
    touchedAt = now;
  }
  if (haptic !== 'none') haptics.say(haptic);
};
