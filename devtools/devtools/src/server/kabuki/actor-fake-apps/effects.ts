import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { InstanceOf, SelfOf } from '@kestack/kabuki/types';

import {
  FakeAppRefused,
  RecentFakeAppSchema,
  type StartEvent,
} from '../../rpc/contract/index.js';
import { FakeBuilds } from '../services/fake-builds/contract/index.js';
import { RecentApps } from '../services/recent-apps/contract/index.js';
import type { FakeAppsShape } from './shape.js';

type Self = SelfOf<typeof FakeAppsShape>;
type Model = InstanceOf<typeof FakeAppsShape>['model'];

const refused = ({ message }: { readonly message: string }) =>
  new FakeAppRefused({ message });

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

export const remember = Command.make('remember', {
  args: Schema.Struct({ recent: Schema.Array(RecentFakeAppSchema) }),
  run: ({ recent }) =>
    Effect.flatMap(RecentApps, (apps) => apps.keep(recent)).pipe(
      Effect.as({ _tag: 'Remembered' as const }),
    ),
});

export const recall = (self: Self) =>
  Effect.gen(function* () {
    const recent = yield* (yield* RecentApps).kept;
    yield* self.send({ _tag: 'Recalled', recent });
  });

export const getFakeApp = (
  self: Self,
  { folder }: { readonly folder: string },
) => Effect.flatMap(self.get, ({ model }) => appAt(model, folder));

export const startFakeApp = (
  self: Self,
  given: { readonly folder: string; readonly again?: boolean },
) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const builds = yield* FakeBuilds;
      const { folder, name } = yield* builds.find(given.folder);
      const build = crypto.randomUUID();
      yield* Effect.acquireRelease(
        self.send({
          _tag: 'BuildBegan',
          build,
          folder,
          name,
          again: given.again === true,
        }),
        () => self.send({ _tag: 'BuildEnded', build }),
      );
      const { model } = yield* self.get;
      const already = model.running.find(({ app }) => app.folder === folder);
      if (already !== undefined && given.again !== true)
        return Stream.succeed<StartEvent>({
          _tag: 'Started',
          app: already.app,
          built: false,
        });
      const mine = model.building.find((one) => one.build === build);
      if (mine === undefined)
        return yield* refused({ message: `${name} is already being built.` });
      return builds.build({ folder, base: `/fakes/${mine.id}/` }).pipe(
        Stream.mapEffect((event) =>
          event._tag === 'Output'
            ? Effect.succeed<StartEvent>(event)
            : Effect.gen(function* () {
                yield* self.send({
                  _tag: 'Built',
                  build,
                  name,
                  files: event.files,
                  builtAt: Date.now(),
                });
                const now = yield* self.get;
                const built = now.model.running.find(
                  (one) => one.build === build,
                );
                if (built === undefined) {
                  yield* builds.discard(event.files);
                  return yield* refused({
                    message: `${name} was stopped while it was being built.`,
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

export const stopFakeApp = (
  self: Self,
  { folder }: { readonly folder: string },
) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const app = yield* appAt(model, folder);
    yield* self.send({ _tag: 'Stopped', id: app.id });
    return app;
  });
