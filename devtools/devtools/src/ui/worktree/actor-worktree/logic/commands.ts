import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Projects } from '../../../services/projects/contract/index.js';

const refused = ({ message }: { readonly message: string }) =>
  Effect.succeed({ _tag: 'Refused' as const, message });

export const listBranches = Command.make('listBranches', {
  args: Schema.Struct({ path: Schema.String }),
  run: ({ path }) =>
    Effect.flatMap(Projects, (projects) => projects.branches(path)).pipe(
      Effect.map((branches) => ({ _tag: 'BranchesListed' as const, branches })),
      Effect.catch(refused),
    ),
});

export const add = Command.make('add', {
  args: Schema.Struct({ path: Schema.String, branch: Schema.String }),
  run: ({ path, branch }) =>
    Effect.flatMap(Projects, (projects) =>
      projects.addWorktree(path, branch),
    ).pipe(
      Effect.map((made) => ({ _tag: 'Added' as const, path: made.path })),
      Effect.catch(refused),
    ),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ path: Schema.String, main: Schema.String }),
  run: ({ path, main }) =>
    Effect.flatMap(Projects, (projects) =>
      projects.removeWorktree(main, path),
    ).pipe(
      Effect.as({ _tag: 'Removed' as const, main }),
      Effect.catch(refused),
    ),
});
