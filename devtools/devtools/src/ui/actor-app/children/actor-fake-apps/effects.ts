import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';
import type { FakeAppsShape } from './shape.js';

export const stop = Command.make('stop', {
  args: Schema.Struct({ folder: Schema.String }),
  run: ({ folder }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.stopFakeApp(folder)).pipe(
      Effect.as({ _tag: 'Stopped' as const, folder }),
      Effect.catch(({ message }) =>
        Effect.succeed({ _tag: 'StopRefused' as const, folder, message }),
      ),
    ),
});

export const forget = Command.make('forget', {
  args: Schema.Struct({ folder: Schema.String }),
  run: ({ folder }) =>
    Effect.flatMap(DevtoolsServer, (server) =>
      server.forgetFakeApp(folder),
    ).pipe(Effect.ignore, Effect.as({ _tag: 'Forgotten' as const })),
});

export const build = (self: SelfOf<typeof FakeAppsShape, 'Building'>) =>
  Effect.gen(function* () {
    const server = yield* DevtoolsServer;
    const { state } = yield* self.get;
    yield* Stream.runForEach(server.startFakeApp(state.folder), (event) =>
      self.send(
        event._tag === 'Output'
          ? { _tag: 'Progressed', line: event.line }
          : { _tag: 'Started' },
      ),
    );
  }).pipe(
    Effect.catch(({ message }) => self.send({ _tag: 'Refused', message })),
    Effect.catchDefect((defect) =>
      self.send({
        _tag: 'Refused',
        message: `DevTools broke while building it.\n${String(defect)}`,
      }),
    ),
  );
