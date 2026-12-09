import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { LiveActivity, type LiveActivitySupport } from '@hybrid/live-activity';
import { about } from './metadata/index.ts';
import {
  timerFrom,
  timerInit,
  timerMessages,
  timerModel,
  type SupportShown,
} from './records/index.ts';

/*
 * Live Activity, the iOS app's own: a timer in the Dynamic Island and on
 * the Lock Screen, which iOS counts down with Hybrid in the background or
 * closed. A tap on it opens Hybrid again.
 */

const shown = (support: LiveActivitySupport): SupportShown =>
  support._tag === 'Ready'
    ? { level: 'ready', variant: support._tag, detail: 'ActivityKit' }
    : support._tag === 'TurnedOff'
      ? {
          level: 'unavailable',
          variant: support._tag,
          detail: 'LiveActivitiesOff',
        }
      : { level: 'unavailable', variant: support._tag, detail: support.reason };

const ready = Effect.flatMap(
  Effect.flatMap(LiveActivity, (service) => service.support),
  (support) =>
    support._tag === 'Ready'
      ? Effect.succeed(support)
      : Effect.fail('Only in the iOS app, with Live Activities on.'),
);

const start = Command.make('start', {
  args: Schema.Struct({ title: Schema.String, seconds: Schema.Number }),
  run: ({ title, seconds }) =>
    Effect.gen(function* () {
      const activity = yield* ready;
      const timer = timerFrom(title, seconds);
      yield* Effect.mapError(activity.start(timer), (error) => error.message);
      return { _tag: 'Started' as const, timer };
    }).pipe(
      Effect.catch((reason) =>
        Effect.succeed({ _tag: 'Failed' as const, reason }),
      ),
    ),
});

const end = Command.make('end', {
  run: () =>
    Effect.gen(function* () {
      const activity = yield* ready;
      yield* Effect.mapError(activity.end, (error) => error.message);
      return { _tag: 'Ended' as const };
    }).pipe(
      Effect.catch((reason) =>
        Effect.succeed({ _tag: 'Failed' as const, reason }),
      ),
    ),
});

export const LiveActivityPage = Page.define({
  path: '/live-activity',
  requires: [LiveActivity],
  metadata: about(
    '/live-activity',
    'Live Activity',
    'A timer in the Dynamic Island and on the Lock Screen: the iOS app’s own.',
  ),
  model: timerModel,
  message: timerMessages,
});

export const LiveActivityLive = LiveActivityPage.build({
  init: timerInit,
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(
          Effect.flatMap(LiveActivity, (service) => service.support),
          (support) => self.send({ _tag: 'Read', support: shown(support) }),
        ),
    },
  },
  on: {
    Read: ({ support }) => ({ model: { support } }),
    TitleTyped: ({ title }) => ({ model: { title } }),
    DurationPicked: ({ duration }) => ({ model: { duration } }),
    StartPressed: (_, { model }) => ({
      model: { failure: null },
      command: start({ title: model.title, seconds: model.duration }),
    }),
    EndPressed: () => ({ model: { failure: null }, command: end() }),
    Started: ({ timer }) => ({ model: { running: timer } }),
    Ended: () => ({ model: { running: null } }),
    Failed: ({ reason }) => ({ model: { failure: reason } }),
  },
});
