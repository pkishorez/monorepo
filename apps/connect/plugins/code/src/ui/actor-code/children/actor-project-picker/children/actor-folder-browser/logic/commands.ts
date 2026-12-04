import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import {
  codeAt,
  failedOf,
  plainly,
} from '../../../../../logic/shared/index.ts';
import { CreateArgs, OpenArgs } from './shared/index.ts';

export const open = Command.make('open', {
  args: OpenArgs,
  run: (args) =>
    Effect.gen(function* () {
      const code = yield* codeAt(args.key);
      const project = yield* code
        .OpenProject({ path: args.path })
        .pipe(Effect.mapError(plainly));
      return project.value.id;
    }).pipe(
      Effect.scoped,
      Effect.exit,
      Effect.map((exit) => ({
        _tag: 'Opened' as const,
        args,
        project: exit._tag === 'Success' ? exit.value : null,
        failed: failedOf(exit),
      })),
    ),
});

export const create = Command.make('create', {
  args: CreateArgs,
  run: ({ key, parent, name }) =>
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      return yield* code
        .CreateFolder({ parent, name })
        .pipe(Effect.mapError(plainly));
    }).pipe(
      Effect.scoped,
      Effect.exit,
      Effect.map((exit) => ({
        _tag: 'Created' as const,
        listing: exit._tag === 'Success' ? exit.value : null,
        failed: failedOf(exit),
      })),
    ),
});
