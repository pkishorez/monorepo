import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { routes } from '../../../../../../routes.js';
import {
  DeleteInstance,
  OpenBrowser,
  StartInstances,
  WorkbenchApps,
} from '../../../../../replica/index.js';
import { WorkbenchServer } from '../../../../../services/workbench-server/contract/index.js';

const refused = ({ message }: { readonly message: string }) =>
  Effect.succeed({ _tag: 'Refused' as const, message });

export const startThenShow = Command.make('startThenShow', {
  args: { ...StartInstances.args.fields, shown: Schema.String },
  run: ({ shown, ...asked }) =>
    Effect.gen(function* () {
      const [started] = yield* StartInstances.effect.run(asked);
      const { project, worktree } = asked;
      if (started !== undefined && started.name !== shown)
        yield* Navigation.use((navigation) =>
          navigation.replace(
            routes.Workbench.Worktree.Instance({
              project,
              worktree,
              instance: started.name,
            }),
          ),
        );
    }).pipe(Effect.catch(refused)),
});

export const deleteThenLeave = Command.make('deleteThenLeave', {
  args: DeleteInstance.args,
  run: (asked) =>
    Effect.gen(function* () {
      yield* DeleteInstance.effect.run(asked);
      const { project, worktree } = asked;
      yield* Navigation.use((navigation) =>
        navigation.replace(routes.Workbench.Worktree({ project, worktree })),
      );
    }).pipe(Effect.catch(refused)),
});

export const openThenShow = Command.make('openThenShow', {
  args: OpenBrowser.args,
  run: (asked) =>
    Effect.gen(function* () {
      const { number } = yield* OpenBrowser.effect.run(asked);
      const { project, worktree, name } = asked;
      yield* Navigation.use((navigation) =>
        navigation.push(
          routes.Workbench.Worktree.Browser({
            project,
            worktree,
            instance: name,
            browser: `${number}`,
          }),
        ),
      );
    }).pipe(Effect.catch(refused)),
});

export const keepSecrets = Command.make('keepSecrets', {
  args: {
    project: Schema.String,
    worktree: Schema.String,
    way: Schema.String,
    values: Schema.Record(Schema.String, Schema.Redacted(Schema.String)),
  },
  run: ({ project, worktree, way, values }) =>
    Effect.gen(function* () {
      const server = yield* WorkbenchServer;
      yield* server.keepSecrets({ project, values });
      yield* WorkbenchApps.effect.refresh({ project, worktree });
      return { _tag: 'SecretsKept' as const, way };
    }).pipe(Effect.catch(refused)),
});
