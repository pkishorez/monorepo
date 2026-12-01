import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { codeAt, failedOf, plainly } from '../../../../logic/shared/index.ts';
import { OnHarness } from './shared/index.ts';

const onCode = <A, E, R>(
  key: string,
  call: (
    code: Effect.Success<ReturnType<typeof codeAt>>,
  ) => Effect.Effect<A, E, R>,
) =>
  codeAt(key).pipe(
    Effect.flatMap(call),
    Effect.mapError(plainly),
    Effect.scoped,
  );

export const enable = Command.make('enable', {
  args: OnHarness,
  run: (args) =>
    onCode(args.key, (code) =>
      code.EnableHarness({ harness: args.harness }),
    ).pipe(
      Effect.exit,
      Effect.map((exit) => ({
        _tag: 'Enabled' as const,
        args,
        failed: failedOf(exit),
      })),
    ),
});

export const disable = Command.make('disable', {
  args: OnHarness,
  run: (args) =>
    onCode(args.key, (code) =>
      code.DisableHarness({ harness: args.harness }),
    ).pipe(
      Effect.exit,
      Effect.map((exit) => ({
        _tag: 'Disabled' as const,
        args,
        failed: failedOf(exit),
      })),
    ),
});

export const test = Command.make('test', {
  args: OnHarness,
  run: (args) =>
    onCode(args.key, (code) =>
      code.TestHarness({ harness: args.harness }),
    ).pipe(
      Effect.match({
        onSuccess: (reply) => ({
          _tag: 'Tested' as const,
          args,
          test: { _tag: 'Replied' as const, reply },
        }),
        onFailure: (error) => ({
          _tag: 'Tested' as const,
          args,
          test: { _tag: 'Failed' as const, why: error.message },
        }),
      }),
    ),
});

export const check = Command.make('check', {
  args: Schema.Struct({ key: Schema.String }),
  run: ({ key }) =>
    onCode(key, (code) => code.CheckHarnesses()).pipe(
      Effect.exit,
      Effect.map((exit) => ({
        _tag: 'Checked' as const,
        failed: failedOf(exit),
      })),
    ),
});
