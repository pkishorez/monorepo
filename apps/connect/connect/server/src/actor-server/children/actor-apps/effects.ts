import { Duration, Effect, Stream } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AppFiles } from '../../../services/app-files/contract/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import type { AppsShape } from './shape.ts';
import { appsSeen, installedKey, leftBehind } from './shared/index.ts';

type Self = SelfOf<typeof AppsShape>;

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const { withData, versions } = yield* (yield* AppFiles).scan;
    yield* self.send({ _tag: 'Recovered', withData, onDisk: versions });
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.andThen(
        Effect.logWarning('The Apps folder could not be read', cause),
        self.send({ _tag: 'Recovered', withData: [], onDisk: [] }),
      ),
    ),
  );

export const check = (self: Self) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    yield* Effect.sleep(Duration.millis(model.checkIn));
    const wanted = yield* (yield* Cloud).wantedApps(model.computerId);
    yield* self.send({ _tag: 'WantedHeard', wanted });
  }).pipe(
    Effect.catchCause((cause) =>
      Effect.andThen(
        Effect.logWarning(cause),
        self.send({
          _tag: 'WantedNotHeard',
          why: 'Cloud did not say which Apps to run',
        }),
      ),
    ),
  );

export const deleteData = (self: Self, id: string) =>
  Effect.flatMap(AppFiles, (files) => files.removeData(id)).pipe(
    Effect.andThen(self.send({ _tag: 'DataDeleted', id })),
    Effect.catchCause((cause) =>
      self.send({ _tag: 'DeleteFailed', id, why: String(cause) }),
    ),
  );

export const removeVersion = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const installed = model.onDisk.find((one) => installedKey(one) === key);
    if (installed === undefined) return;
    yield* (yield* AppFiles)
      .removeVersion(installed)
      .pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning(
            `${installed.id} ${installed.version} could not be deleted`,
            cause,
          ),
        ),
      );
    yield* self.send({ _tag: 'VersionRemoved', ...installed });
  });

export const operations = {
  apps: (self) =>
    Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
      Stream.map(({ model }) => appsSeen(model)),
      Stream.changesWith(
        (before, after) => JSON.stringify(before) === JSON.stringify(after),
      ),
      Stream.toQueue({ capacity: 'unbounded' }),
    ),
  checkWithCloud: (self) => Effect.asVoid(self.send({ _tag: 'CheckAsked' })),
  deleteData: (self, { id }) =>
    Effect.gen(function* () {
      const { model, state } = yield* self.get;
      if (state._tag !== 'Watching' || !leftBehind(model).includes(id))
        return yield* Effect.fail({
          _tag: 'Refused',
          why: `${id} is not data left behind by an App no longer wanted`,
        } as const);
      yield* self.send({ _tag: 'DeleteAsked', id });
      const after = yield* self.until(
        ({ model }) => !model.deleting.includes(id),
      );
      if (after.model.withData.includes(id))
        return yield* Effect.fail({
          _tag: 'Refused',
          why: `The data of ${id} could not be deleted`,
        } as const);
    }),
} satisfies OperationsOf<typeof AppsShape>;
