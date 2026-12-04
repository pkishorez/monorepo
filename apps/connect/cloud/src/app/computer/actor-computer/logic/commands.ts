import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import {
  ChangeInstance,
  InstanceChange,
  reasonOf,
  retrySaved,
} from '../../../logic/shared/index.ts';
import { Cloud } from '../../../../services/cloud/contract/index.ts';

export const add = Command.make('add', {
  args: Schema.Struct({
    account: Schema.String,
    computer: Schema.String,
    change: InstanceChange,
  }),
  run: (args) =>
    ChangeInstance(args).pipe(
      Effect.as({ _tag: 'Added' as const }),
      Effect.catch((error) =>
        Effect.succeed({ _tag: 'AddFailed' as const, reason: reasonOf(error) }),
      ),
    ),
});

export const rename = Command.make('rename', {
  args: Schema.Struct({ id: Schema.String, name: Schema.String }),
  run: ({ id, name }) =>
    Effect.flatMap(Cloud, (cloud) =>
      cloud.Rename({
        id,
        displayName: name.trim() === '' ? null : name.trim(),
      }),
    ).pipe(
      Effect.as({ _tag: 'Settled' as const, removed: false }),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'ActionFailed' as const,
          reason: reasonOf(error),
        }),
      ),
    ),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(Cloud, (cloud) => cloud.Remove({ id })).pipe(
      Effect.as({ _tag: 'Settled' as const, removed: true }),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'ActionFailed' as const,
          reason: reasonOf(error),
        }),
      ),
    ),
});

export const retry = Command.make('retry', {
  args: Schema.Struct({}),
  run: () => retrySaved,
});
