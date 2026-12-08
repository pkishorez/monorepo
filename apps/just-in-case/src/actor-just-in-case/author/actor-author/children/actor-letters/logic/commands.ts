import { Cause, Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Time } from '../../../../../../services/time/contract/index.ts';
import {
  Vault,
  VaultUnavailable,
} from '../../../../../../services/vault/contract/index.ts';
import { LettersReplica } from '../../../logic/shared/index.ts';
import { Draft } from './shared/index.ts';

interface Saving {
  readonly account: string;
  readonly id: string | null;
  readonly shownAs: string;
  readonly to: string;
  readonly body: string;
  readonly writtenAt: number;
}

const SaveLetter = Replica.mutation('SaveLetter', {
  uses: [LettersReplica],
  optimistic: ({ account, id, shownAs, to, body, writtenAt }: Saving) => {
    const { letters } = LettersReplica.at(account);
    if (id !== null)
      letters.update(id, (draft) => {
        draft.to = to;
        draft.body = body;
        draft.writtenAt = writtenAt;
      });
    else
      letters.insert({ id: shownAs, account, to, body, link: '', writtenAt });
  },
  run: ({ account, id, to, body }) =>
    Effect.flatMap(Vault, (vault) =>
      Effect.map(vault.save(account, { id, to, body }), (wire) => [wire]),
    ),
});

const RemoveLetter = Replica.mutation('RemoveLetter', {
  uses: [LettersReplica],
  optimistic: ({
    account,
    id,
  }: {
    readonly account: string;
    readonly id: string;
  }) => LettersReplica.at(account).letters.delete(id),
  run: ({ account, id }) =>
    Effect.flatMap(Vault, (vault) =>
      Effect.map(vault.remove(account, id), (wire) => [wire]),
    ),
});

const NOT_KEPT =
  'Couldn’t reach your vault, so this letter wasn’t kept. Your words are still here: try again.';

const NOT_REMOVED =
  'Couldn’t reach your vault, so that letter is still there. Try again.';

const isUnreachable = (cause: Cause.Cause<unknown>) => {
  const error = Cause.findErrorOption(cause);
  return error._tag === 'Some' && Schema.is(VaultUnavailable)(error.value);
};

const reasonOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : String(error);
};

const problemOf = (
  exit: Exit.Exit<unknown, unknown>,
  {
    unreachable,
    other,
  }: { readonly unreachable: string; readonly other: string },
) => {
  if (Exit.isSuccess(exit)) return Effect.succeed(null);
  if (isUnreachable(exit.cause)) return Effect.succeed(unreachable);
  return Effect.as(
    Effect.logError(other, exit.cause),
    `${other}: ${reasonOf(exit.cause)}`,
  );
};

const KEEPING = {
  unreachable: NOT_KEPT,
  other: 'Something went wrong, so this letter wasn’t kept',
};

const REMOVING = {
  unreachable: NOT_REMOVED,
  other: 'Something went wrong, so that letter is still there',
};

export const save = Command.make('save', {
  args: Schema.Struct({ account: Schema.String, draft: Draft }),
  run: ({ account, draft }) =>
    Effect.gen(function* () {
      const writtenAt = yield* Effect.flatMap(Time, (time) => time.now);
      const exit = yield* Effect.exit(
        SaveLetter({
          account,
          id: draft.id,
          shownAs: `writing-${writtenAt}`,
          to: draft.to.trim(),
          body: draft.body,
          writtenAt,
        }),
      );
      return {
        _tag: 'SaveEnded' as const,
        failed: yield* problemOf(exit, KEEPING),
        draft,
      };
    }),
});

export const remove = Command.make('remove', {
  args: Schema.Struct({ account: Schema.String, id: Schema.String }),
  run: (args) =>
    Effect.gen(function* () {
      const exit = yield* Effect.exit(RemoveLetter(args));
      return {
        _tag: 'RemoveEnded' as const,
        failed: yield* problemOf(exit, REMOVING),
      };
    }),
});
