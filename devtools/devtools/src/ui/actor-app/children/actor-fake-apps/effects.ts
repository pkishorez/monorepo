import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';
import { keptOf } from './shared/index.js';
import type { FakeAppsShape } from './shape.js';

const refusal = (defect: unknown) =>
  `DevTools broke while doing it.\n${String(defect)}`;

export const remove = Command.make('remove', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.removeFakeApp(id)).pipe(
      Effect.ignore,
      Effect.as({ _tag: 'Removed' as const }),
    ),
});

export const add = (self: SelfOf<typeof FakeAppsShape, 'Adding'>) =>
  Effect.gen(function* () {
    const server = yield* DevtoolsServer;
    const { state } = yield* self.get;
    const { id } = yield* server.addFakeApp(state.folder);
    yield* self.send({ _tag: 'Added', id });
  }).pipe(
    Effect.catch(({ message }) => self.send({ _tag: 'Refused', message })),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'Refused', message: refusal(defect) }),
    ),
  );

export const rebuild = (self: SelfOf<typeof FakeAppsShape>, id: string) =>
  Effect.gen(function* () {
    const server = yield* DevtoolsServer;
    const app = keptOf(yield* self.get).find((one) => one.id === id);
    if (app === undefined) return yield* self.send({ _tag: 'Rebuilt', id });
    yield* Stream.runDrain(server.startFakeApp(app.folder, { again: true }));
    yield* self.send({ _tag: 'Rebuilt', id });
  }).pipe(
    Effect.catch(({ message }) =>
      self.send({ _tag: 'RebuildRefused', id, message }),
    ),
    Effect.catchDefect((defect) =>
      self.send({ _tag: 'RebuildRefused', id, message: refusal(defect) }),
    ),
  );
