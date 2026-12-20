import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { AskedShotsSchema } from '../../../../server/rpc/contract/index.js';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';
import type { FakeAppShape } from './shape.js';

const answered = (refused: string | null) => ({
  _tag: 'ShotsAnswered' as const,
  refused,
});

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

export const beginShots = Command.make('beginShots', {
  args: Schema.Struct({
    id: Schema.String,
    ...AskedShotsSchema.fields,
  }),
  run: ({ id, ...asked }) =>
    Effect.flatMap(DevtoolsServer, (server) =>
      server.beginShots(id, asked),
    ).pipe(
      Effect.as(answered(null)),
      Effect.catch(({ message }) => Effect.succeed(answered(message))),
    ),
});

export const endShots = Command.make('endShots', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.endShots(id)).pipe(
      Effect.as(answered(null)),
      Effect.catch(({ message }) => Effect.succeed(answered(message))),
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
