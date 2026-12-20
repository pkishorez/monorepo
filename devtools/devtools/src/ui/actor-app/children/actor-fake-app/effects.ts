import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';
import type { FakeAppShape } from './shape.js';

export const stop = Command.make('stop', {
  args: Schema.Struct({ folder: Schema.String }),
  run: ({ folder }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.stopFakeApp(folder)).pipe(
      Effect.as({ _tag: 'Stopped' as const }),
      Effect.catch(({ message }) =>
        Effect.succeed({ _tag: 'StopRefused' as const, message }),
      ),
    ),
});

export const build = (self: SelfOf<typeof FakeAppShape, 'Rebuilding'>) =>
  Effect.gen(function* () {
    const server = yield* DevtoolsServer;
    const { state } = yield* self.get;
    yield* Stream.runForEach(
      server.startFakeApp(state.folder, { again: true }),
      (event) =>
        self.send(
          event._tag === 'Output'
            ? { _tag: 'Progressed', line: event.line }
            : { _tag: 'Rebuilt' },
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
