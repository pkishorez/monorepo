import { Effect, Option, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import {
  type Seen,
  Versions,
} from '../../../../services/versions/contract/index.ts';
import { type HubUpdateShape, runsOnPhone, seenOf } from './shared/index.ts';

const STOPPED = 'The update stopped unexpectedly.';

const TOO_SLOW = 'The newer Hub did not finish downloading in time.';

const DID_NOT_TAKE = 'The newer Hub did not take over.';

const waited = (self: {
  readonly send: (message: {
    readonly _tag: 'Waited';
  }) => Effect.Effect<unknown>;
}) =>
  Effect.flatMap(Versions, ({ pace }) =>
    self.send({ _tag: 'Waited' }).pipe(Effect.delay(pace.checkEvery)),
  );

export const startingWorkers: WorkersOf<typeof HubUpdateShape, 'Starting'> = {
  start: {
    run: (self) =>
      Effect.gen(function* () {
        const versions = yield* Versions;
        if (!(yield* versions.onPhone))
          return yield* self.send({ _tag: 'BrowserFound' });
        yield* Effect.sleep(versions.pace.firstCheckAfter);
        yield* self.send({ _tag: 'Started', running: yield* versions.running });
      }),
  },
};

export const checkingWorkers: WorkersOf<typeof HubUpdateShape, 'Checking'> = {
  look: {
    run: (self) =>
      Effect.flatMap(Versions, ({ live }) => live).pipe(
        Effect.catchDefect(() => Effect.succeed(null)),
        Effect.flatMap((found) => self.send({ _tag: 'Looked', live: found })),
      ),
  },
};

export const currentWorkers: WorkersOf<typeof HubUpdateShape, 'Current'> = {
  recheck: { run: waited },
};

export const installingWorkers: WorkersOf<typeof HubUpdateShape, 'Installing'> =
  {
    install: {
      run: (self) =>
        Effect.gen(function* () {
          const { install, pace } = yield* Versions;
          const installed = yield* Effect.timeoutOption(
            install,
            pace.installWithin,
          );
          yield* self.send(
            Option.isSome(installed)
              ? { _tag: 'Installed', build: installed.value }
              : { _tag: 'InstallFailed', why: TOO_SLOW },
          );
        }).pipe(
          Effect.catchTag('HubRefused', ({ why }) =>
            self.send({ _tag: 'InstallFailed', why }),
          ),
          Effect.catchDefect(() =>
            self.send({ _tag: 'InstallFailed', why: STOPPED }),
          ),
        ),
    },
  };

export const readyWorkers: WorkersOf<typeof HubUpdateShape, 'Ready'> = {
  away: {
    run: (self) =>
      Effect.flatMap(Versions, ({ hidden }) => hidden).pipe(
        Effect.andThen(self.send({ _tag: 'WentAway' })),
      ),
  },
};

export const updatingWorkers: WorkersOf<typeof HubUpdateShape, 'Updating'> = {
  move: {
    run: (self) =>
      Effect.gen(function* () {
        const { useHub, pace } = yield* Versions;
        yield* useHub;
        yield* Effect.sleep(pace.installWithin);
        yield* self.send({ _tag: 'UpdateFailed', why: DID_NOT_TAKE });
      }).pipe(
        Effect.catchTag('HubRefused', ({ why }) =>
          self.send({ _tag: 'UpdateFailed', why }),
        ),
        Effect.catchDefect(() =>
          self.send({ _tag: 'UpdateFailed', why: STOPPED }),
        ),
      ),
  },
};

export const failedWorkers: WorkersOf<typeof HubUpdateShape, 'Failed'> = {
  retry: { run: waited },
};

const sameSeen = (one: Seen, other: Seen) =>
  JSON.stringify(one) === JSON.stringify(other);

export const workers: WorkersOf<typeof HubUpdateShape> = {
  mirror: {
    while: runsOnPhone,
    run: (self) =>
      Effect.flatMap(Versions, ({ show }) =>
        show(
          Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
            Stream.map(seenOf),
            Stream.filter((seen): seen is Seen => seen !== null),
            Stream.changesWith(sameSeen),
          ),
        ),
      ),
  },
};
