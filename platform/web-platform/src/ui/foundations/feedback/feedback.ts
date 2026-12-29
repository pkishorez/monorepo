/**
 * Every moment a person is told of, each one name for how it looks, feels
 * and sounds.
 *
 * `press`: a finger is on a button. `change`: a switch, a checkbox, a radio
 * or a tab took a new value. `pass`: a finger crossed the point where letting
 * go will act. `sent`: what they wrote is on its way. `done`: work they
 * waited for went well. `ask`: the app waits for their answer. `fail`:
 * something went wrong.
 */
export const MOMENTS = [
  'press',
  'change',
  'pass',
  'sent',
  'done',
  'ask',
  'fail',
] as const;

export type Moment = (typeof MOMENTS)[number];

const BUZZ_MS = 8;

const listeners = new Set<(moment: Moment) => void>();

/** Calls `listener` at every moment, for the app's haptics and sounds. */
export const onFeedback = (
  listener: (moment: Moment) => void,
): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Says that a moment has come.
 *
 * The components say `press`, `change`, `pass`, `done` and `fail` themselves;
 * an app says the rest. With nobody listening only `pass` is felt, as a short
 * buzz in a browser that can.
 */
export const feedback = (moment: Moment): void => {
  if (listeners.size === 0 && moment === 'pass') navigator.vibrate?.(BUZZ_MS);
  for (const listener of listeners) listener(moment);
};
