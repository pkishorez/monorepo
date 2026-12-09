import { Schema } from 'effect';
import { SupportShown } from './records.ts';

/*
 * What the three device-only pages share: a timer the device shows
 * outside the app (the desktop's island, iOS's Live Activity, Android's
 * Live Update), what it is for and how long it runs, and the Model and
 * Messages around it. Each page adds its own service and commands.
 */

/** How long a timer can run, in seconds. */
export const DURATIONS = [15, 60, 300] as const;
export const Duration = Schema.Literals(DURATIONS);

/** A timer the device is showing: what it is for, and when it ends, in ms since the epoch. */
export const TimerRecord = Schema.Struct({
  title: Schema.String,
  endsAt: Schema.Number,
});
export type TimerRecord = typeof TimerRecord.Type;

export const timerModel = {
  support: Schema.NullOr(SupportShown),
  title: Schema.String,
  duration: Duration,
  running: Schema.NullOr(TimerRecord),
  failure: Schema.NullOr(Schema.String),
};

export const timerMessages = {
  Read: { support: SupportShown },
  TitleTyped: Schema.Struct({ title: Schema.String }).annotate({
    description: 'Type what the timer is for',
  }),
  DurationPicked: Schema.Struct({ duration: Duration }).annotate({
    description: 'Pick how long the timer runs, in seconds',
  }),
  StartPressed: Schema.Struct({}).annotate({
    description:
      'Start the timer, which the device keeps showing outside the app',
  }),
  EndPressed: Schema.Struct({}).annotate({
    description: 'End the timer before it runs out',
  }),
  Started: { timer: TimerRecord },
  Ended: {},
  Failed: { reason: Schema.String },
};

export const timerInit = () => ({
  model: {
    support: null,
    title: 'Tea is ready',
    duration: 60 as const,
    running: null,
    failure: null,
  },
});

/** The timer for `title` that runs for `seconds` from now. */
export const timerFrom = (title: string, seconds: number): TimerRecord => ({
  title: title.trim() === '' ? 'Timer' : title.trim(),
  endsAt: Date.now() + seconds * 1000,
});
