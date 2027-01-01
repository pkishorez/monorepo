import { Effect, Stream } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { AppFiles } from '../../../services/app-files/contract/index.ts';
import type { AppsShape } from './shape.ts';
import { appsSeen, installedKey, leftBehind } from './shared/index.ts';

type Self = SelfOf<typeof AppsShape>;

const orWarn = <A>(doing: string, instead: A) =>
  Effect.catchCause((cause) =>
    Effect.as(Effect.logWarning(doing, cause), instead),
  );

export const recover = (self: Self) =>
  Effect.gen(function* () {
    const files = yield* AppFiles;
    const { withData, servers } = yield* files.scan.pipe(
      orWarn('The Apps folder could not be read', {
        withData: [],
        servers: [],
      }),
    );
    const wanted = yield* files.remembered.pipe(
      orWarn('The Apps last run could not be read', null),
    );
    yield* self.send({
      _tag: 'Recovered',
      withData,
      onDisk: servers,
      wanted,
    });
  });

export const adopt = (self: Self) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const { wanted } = props;
    if (wanted === null) return;
    yield* (yield* AppFiles)
      .remember(wanted)
      .pipe(orWarn('The Apps to run could not be kept', undefined));
    yield* self.send({ _tag: 'WantedHeard', wanted });
  });

export const deleteData = (self: Self, id: string) =>
  Effect.flatMap(AppFiles, (files) => files.removeData(id)).pipe(
    Effect.andThen(self.send({ _tag: 'DataDeleted', id })),
    Effect.catchCause((cause) =>
      self.send({ _tag: 'DeleteFailed', id, why: String(cause) }),
    ),
  );

export const removeServer = (self: Self, key: string) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const installed = model.onDisk.find((one) => installedKey(one) === key);
    if (installed === undefined) return;
    yield* (yield* AppFiles)
      .removeServer(installed)
      .pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning(
            `${installedKey(installed)} could not be deleted`,
            cause,
          ),
        ),
      );
    yield* self.send({ _tag: 'ServerRemoved', ...installed });
  });

export const operations = {
  apps: (self) =>
    Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
      Stream.map(appsSeen),
      Stream.changesWith(
        (before, after) => JSON.stringify(before) === JSON.stringify(after),
      ),
      Stream.toQueue({ capacity: 'unbounded' }),
    ),
  deleteData: (self, { id }) =>
    Effect.gen(function* () {
      const { model, state } = yield* self.get;
      if (state._tag === 'Watching' && !model.withData.includes(id)) return;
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
