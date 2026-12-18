import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { DevtoolsServer } from '../../../../services/devtools-server/contract/index.js';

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
