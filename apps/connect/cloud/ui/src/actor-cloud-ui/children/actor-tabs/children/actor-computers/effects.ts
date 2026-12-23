import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { NewBuild } from '../../../../../services/new-build/contract/index.ts';
import type { ComputersShape } from './shape.ts';

export const tellToCheck = Command.make('tellToCheck', {
  args: Schema.Struct({
    computers: Schema.Array(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
  }),
  run: ({ computers }) =>
    Effect.flatMap(ConnectServer, ({ checkWithCloud }) =>
      Effect.forEach(computers, (at) => Effect.ignore(checkWithCloud(at)), {
        concurrency: 'unbounded',
        discard: true,
      }),
    ),
});

export const watchPage = (self: SelfOf<typeof ComputersShape>) =>
  Effect.flatMap(NewBuild, ({ isReady }) =>
    Stream.runForEach(isReady, (isOld) =>
      self.send({ _tag: 'PageSaid', isOld }),
    ),
  );

export const takeNewPage = Command.make('takeNewPage', {
  args: Schema.Struct({}),
  run: () => Effect.flatMap(NewBuild, ({ take }) => take),
});
