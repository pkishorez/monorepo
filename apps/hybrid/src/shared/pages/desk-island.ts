import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '@kestack/kabuki/routing';
import { DeskIsland, type DeskIslandSupport } from '@hybrid/desk-island';
import { about } from './metadata/index.ts';
import {
  timerFrom,
  timerInit,
  timerMessages,
  timerModel,
  type SupportShown,
} from './records/index.ts';

/*
 * Desk Island, the desktop app's own: a timer in a pill at the top of
 * the screen, over every app, that keeps counting with Hybrid in the
 * background or its window closed, and brings it back when clicked.
 */

const shown = (support: DeskIslandSupport): SupportShown =>
  support._tag === 'Ready'
    ? { level: 'ready', variant: support._tag, detail: 'Floating window' }
    : { level: 'unavailable', variant: support._tag, detail: support.reason };

const ready = Effect.flatMap(
  Effect.flatMap(DeskIsland, (island) => island.support),
  (support) =>
    support._tag === 'Ready'
      ? Effect.succeed(support)
      : Effect.fail('Only in the desktop app.'),
);

const start = Command.make('start', {
  args: Schema.Struct({ title: Schema.String, seconds: Schema.Number }),
  run: ({ title, seconds }) =>
    Effect.gen(function* () {
      const island = yield* ready;
      const timer = timerFrom(title, seconds);
      yield* Effect.mapError(island.start(timer), (error) => error.message);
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
      const island = yield* ready;
      yield* Effect.mapError(island.end, (error) => error.message);
      return { _tag: 'Ended' as const };
    }).pipe(
      Effect.catch((reason) =>
        Effect.succeed({ _tag: 'Failed' as const, reason }),
      ),
    ),
});

export const DeskIslandPage = Page.define({
  path: '/desk-island',
  requires: [DeskIsland],
  metadata: about(
    '/desk-island',
    'Desk Island',
    'A timer in a pill at the top of the screen, over every app: the desktop app’s own.',
  ),
  model: timerModel,
  message: timerMessages,
});

export const DeskIslandLive = DeskIslandPage.build({
  init: timerInit,
  workers: {
    read: {
      run: (self) =>
        Effect.flatMap(
          Effect.flatMap(DeskIsland, (island) => island.support),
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
