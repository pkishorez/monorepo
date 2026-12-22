import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { BrowserAct } from '../../../../../../../server/workbench/rpc/workbench/contract/index.js';
import { routes } from '../../../../../../routes.js';
import { CloseBrowser } from '../../../../../replica/index.js';
import { WorkbenchServer } from '../../../../../services/workbench-server/contract/index.js';

export const pass = Command.make('pass', {
  args: { id: Schema.String, acts: Schema.Array(BrowserAct) },
  run: (asked) =>
    Effect.flatMap(WorkbenchServer, (server) =>
      server.actInBrowser(asked),
    ).pipe(Effect.ignore, Effect.as({ _tag: 'Passed' as const })),
});

export const closeThenLeave = Command.make('closeThenLeave', {
  args: {
    id: Schema.String,
    project: Schema.String,
    worktree: Schema.String,
  },
  run: ({ id, ...at }) =>
    Effect.gen(function* () {
      yield* CloseBrowser.effect.run({ id });
      yield* Navigation.use((navigation) =>
        navigation.replace(routes.Workbench.Worktree(at)),
      );
    }).pipe(
      Effect.catch(({ message }) =>
        Effect.succeed({ _tag: 'Refused' as const, message }),
      ),
    ),
});
