import { Effect, Stream } from 'effect';
import type { InstanceOf, OperationsOf } from '@kestack/kabuki/types';

import {
  FakeAppRefused,
  type StartEvent,
} from '../../../rpc/contract/index.js';
import { FakeBuilds } from '../../services/fake-builds/contract/index.js';
import { runningAt, type FakeAppsShape } from './shared/index.js';

type Model = InstanceOf<typeof FakeAppsShape>['model'];

const refused = ({ message }: { readonly message: string }) =>
  new FakeAppRefused({ message });

const appAt = (model: Model, folder: string) =>
  Effect.gen(function* () {
    const builds = yield* FakeBuilds;
    const found = runningAt(model, yield* builds.resolve(folder));
    return found === undefined
      ? yield* refused({ message: `No Fake App runs from ${folder}.` })
      : found.app;
  });

export const operations = {
  getFakeApps: (self) =>
    Effect.map(self.get, ({ model }) => model.running.map(({ app }) => app)),
  getFakeApp: (self, { folder }) =>
    Effect.flatMap(self.get, ({ model }) => appAt(model, folder)),
  startFakeApp: (self, given) =>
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
    ).pipe(Stream.mapError(refused), Stream.toQueue({ capacity: 'unbounded' })),
  stopFakeApp: (self, { folder }) =>
    Effect.gen(function* () {
      const { model } = yield* self.get;
      const app = yield* appAt(model, folder);
      yield* self.send({ _tag: 'Stopped', id: app.id });
      return app;
    }),
  forgetRecent: (self, { folder }) =>
    Effect.asVoid(self.send({ _tag: 'Forgotten', folder })),
} satisfies OperationsOf<typeof FakeAppsShape>;
