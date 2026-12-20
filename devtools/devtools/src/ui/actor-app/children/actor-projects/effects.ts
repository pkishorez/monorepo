import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';
import type { ProjectsShape } from './shape.js';

export const remove = Command.make('remove', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(DevtoolsServer, (server) => server.removeProject(id)).pipe(
      Effect.ignore,
      Effect.as({ _tag: 'Removed' as const }),
    ),
});

export const add = (self: SelfOf<typeof ProjectsShape, 'Adding'>) =>
  Effect.gen(function* () {
    const server = yield* DevtoolsServer;
    const { state } = yield* self.get;
    const { id } = yield* server.addProject(state.folder);
    yield* self.send({ _tag: 'Added', id });
  }).pipe(
    Effect.catch(({ message }) => self.send({ _tag: 'Refused', message })),
    Effect.catchDefect((defect) =>
      self.send({
        _tag: 'Refused',
        message: `DevTools broke while doing it.\n${String(defect)}`,
      }),
    ),
  );
