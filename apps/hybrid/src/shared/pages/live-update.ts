import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { LiveUpdate, type LiveUpdateSupport } from '@hybrid/live-update';
import { about } from './metadata/index.ts';
import {
  timerFrom,
  timerInit,
  timerMessages,
  timerModel,
  type SupportShown,
} from './records/index.ts';

/*
 * Live Update, the Android app's own: a timer as an ongoing notification
 * Android counts down with Hybrid in the background or closed, promoted
 * to the status bar and the Lock Screen on Android 16. A tap on it opens
 * Hybrid again. Start asks for notifications first, when Android still
 * can.
 */

const shown = (support: LiveUpdateSupport): SupportShown =>
  support._tag === 'Ready'
    ? { level: 'ready', variant: support._tag, detail: 'Notification' }
    : support._tag === 'NeedsPermission'
      ? { level: 'permission', variant: support._tag, detail: 'Not asked yet' }
      : support._tag === 'Denied'
        ? {
            level: 'unavailable',
            variant: support._tag,
            detail: 'Turned off in settings',
          }
        : {
            level: 'unavailable',
            variant: support._tag,
            detail: support.reason,
          };

const ready = Effect.gen(function* () {
  const first = yield* Effect.flatMap(LiveUpdate, (service) => service.support);
  const support =
    first._tag === 'NeedsPermission' ? yield* first.request : first;
  return support._tag === 'Ready'
    ? support
    : yield* Effect.fail('Only in the Android app, with notifications on.');
});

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

export const LiveUpdatePage = Page.define({
  path: '/live-update',
  requires: [LiveUpdate],
  metadata: about(
    '/live-update',
    'Live Update',
    'A timer as an ongoing notification Android counts down: the Android app’s own.',
  ),
  model: timerModel,
  message: timerMessages,
});

export const LiveUpdateLive = LiveUpdatePage.build({
  init: timerInit,
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(
          Effect.flatMap(LiveUpdate, (service) => service.support),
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
    Started: ({ timer }) => ({
      model: {
        running: timer,
        support: {
          level: 'ready' as const,
          variant: 'Ready',
          detail: 'Notification',
        },
      },
    }),
    Ended: () => ({ model: { running: null } }),
    Failed: ({ reason }) => ({ model: { failure: reason } }),
  },
});
