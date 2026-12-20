import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { InstanceOf, SelfOf } from '@kestack/kabuki/types';

import {
  FakeAppRefused,
  KeptFakeAppSchema,
  type KeptFakeApp,
  type StartEvent,
} from '../../rpc/contract/index.js';
import { FakeBuilds } from '../services/fake-builds/contract/index.js';
import {
  KeptApps,
  type StoredApp,
} from '../services/kept-apps/contract/index.js';
import { freeId } from './shared/index.js';
import type { FakeAppsShape } from './shape.js';

type Self = SelfOf<typeof FakeAppsShape>;
type Model = InstanceOf<typeof FakeAppsShape>['model'];

const refused = ({ message }: { readonly message: string }) =>
  new FakeAppRefused({ message });

const stored = (kept: ReadonlyArray<KeptFakeApp>) =>
  kept.map(({ id, folder, name }) => ({ id, folder, name }));

const appAt = ({ running }: Model, folder: string) =>
  Effect.gen(function* () {
    const builds = yield* FakeBuilds;
    const resolved = yield* builds.resolve(folder);
    const found = running
      .filter(
        ({ app }) =>
          resolved === app.folder || resolved.startsWith(`${app.folder}/`),
      )
      .sort((one, other) => other.app.folder.length - one.app.folder.length)[0];
    return found === undefined
      ? yield* refused({ message: `No Fake App runs from ${folder}.` })
      : found.app;
  });

const Kept = Schema.Struct({ kept: Schema.Array(KeptFakeAppSchema) });

export const remember = Command.make('remember', {
  args: Kept,
  run: ({ kept }) =>
    Effect.flatMap(KeptApps, (apps) => apps.keep(stored(kept))).pipe(
      Effect.as({ _tag: 'Remembered' as const }),
    ),
});

export const forget = Command.make('forget', {
  args: Schema.Struct({ ...Kept.fields, id: Schema.String }),
  run: ({ kept, id }) =>
    Effect.gen(function* () {
      yield* (yield* KeptApps).keep(stored(kept));
      yield* (yield* FakeBuilds).discard(id);
      return { _tag: 'Remembered' as const };
    }),
});

const fromRecent = (
  recent: ReadonlyArray<{ readonly folder: string; readonly name: string }>,
) =>
  recent.reduce<ReadonlyArray<StoredApp>>(
    (kept, { folder, name }) => [
      ...kept,
      {
        id: freeId(
          name,
          kept.map(({ id }) => id),
        ),
        folder,
        name,
      },
    ],
    [],
  );

const keptBefore = Effect.gen(function* () {
  const apps = yield* KeptApps;
  const kept = yield* apps.kept;
  if (kept !== null) return kept;
  const recent = fromRecent(yield* apps.recent);
  yield* apps.keep(recent);
  return recent;
});

export const recall = (self: Self) =>
  Effect.gen(function* () {
    const builds = yield* FakeBuilds;
    const kept = yield* Effect.forEach(yield* keptBefore, (app) =>
      Effect.map(builds.where(app.folder), (where) => ({ ...app, where })),
    );
    const served = yield* Effect.forEach(kept, ({ id }) =>
      Effect.map(builds.built(id), (built) =>
        built === undefined ? [] : [{ id, ...built }],
      ),
    );
    yield* self.send({ _tag: 'Recalled', kept, served: served.flat() });
  });

const recalled = (self: Self) => self.until(({ model }) => model.recalled);

export const locate = (self: Self) =>
  Effect.gen(function* () {
    const builds = yield* FakeBuilds;
    const { model } = yield* recalled(self);
    yield* Effect.forEach(model.kept, ({ id, folder }) =>
      Effect.flatMap(builds.where(folder), (where) =>
        self.send({ _tag: 'Located', id, where }),
      ),
    );
  });

export const getFakeApp = (
  self: Self,
  { folder }: { readonly folder: string },
) => Effect.flatMap(self.get, ({ model }) => appAt(model, folder));

export const addFakeApp = (self: Self, given: { readonly folder: string }) =>
  Effect.gen(function* () {
    const builds = yield* FakeBuilds;
    yield* recalled(self);
    const { folder, name } = yield* builds.find(given.folder);
    const where = yield* builds.where(folder);
    yield* self.send({ _tag: 'Added', folder, name, where });
    const { model } = yield* self.get;
    return yield* Effect.fromNullishOr(
      model.kept.find((one) => one.folder === folder),
    ).pipe(Effect.orDie);
  }).pipe(Effect.mapError(refused));

export const startFakeApp = (
  self: Self,
  given: { readonly folder: string; readonly again?: boolean },
) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const builds = yield* FakeBuilds;
      const { id, folder, name } = yield* addFakeApp(self, given);
      const build = crypto.randomUUID();
      yield* Effect.acquireRelease(
        self.send({ _tag: 'BuildBegan', build, id }),
        () => self.send({ _tag: 'BuildEnded', build }),
      );
      const { model } = yield* self.get;
      const already = model.running.find(({ app }) => app.id === id);
      if (already !== undefined && given.again !== true)
        return Stream.succeed<StartEvent>({
          _tag: 'Started',
          app: already.app,
          built: false,
        });
      if (!model.building.some((one) => one.build === build))
        return yield* refused({ message: `${name} is already being built.` });
      return builds.build({ folder, id, base: `/fakes/${id}/` }).pipe(
        Stream.mapEffect((event) =>
          event._tag === 'Output'
            ? Effect.succeed<StartEvent>(event)
            : Effect.gen(function* () {
                yield* self.send({
                  _tag: 'Built',
                  build,
                  files: event.files,
                  builtAt: Date.now(),
                });
                const now = yield* self.get;
                const built = now.model.running.find(
                  (one) => one.build === build,
                );
                if (built === undefined) {
                  yield* builds.discard(id);
                  return yield* refused({
                    message: `${name} was removed while it was being built.`,
                  });
                }
                return {
                  _tag: 'Started',
                  app: built.app,
                  built: true,
                } as const;
              }),
        ),
      );
    }),
  ).pipe(Stream.mapError(refused), Stream.toQueue({ capacity: 'unbounded' }));
