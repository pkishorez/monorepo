import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';

import {
  ReadAnalysis,
  ReadBranches,
  ReadChanges,
  ReadPackage,
} from '../../../../replica/index.js';

export const reread = Command.make('Project.Reread', {
  args: Schema.Struct({
    root: Schema.String,
    branch: Schema.NullOr(Schema.String),
    base: Schema.NullOr(Schema.String),
    package: Schema.NullOr(Schema.String),
  }),
  run: ({ root, branch, base, package: path }) =>
    Effect.all(
      [
        ReadAnalysis.effect.refresh({ root, branch }),
        ReadBranches.effect.refresh({ root }),
        ReadChanges.effect.refresh({ root, branch, base }),
        ...(path === null
          ? []
          : [ReadPackage.effect.refresh({ root, branch, path })]),
      ],
      { discard: true, concurrency: 'unbounded' },
    ).pipe(Effect.ignoreCause({ log: true })),
});
