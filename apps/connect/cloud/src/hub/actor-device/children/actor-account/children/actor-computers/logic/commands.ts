import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { nextUlid } from '@kestack/std-toolkit/core';
import { Replica, type Wire } from '@kestack/std-toolkit/replica';
import { Cloud } from '../../../../../../services/cloud/contract/index.ts';
import { Phone } from '../../../../../../services/phone/contract/index.ts';
import { GroupingRow, Listing } from '../../../../../logic/shared/index.ts';
import { Change } from '../../../logic/shared/index.ts';
import { Grouping } from './shared/index.ts';

export const change = Command.make('change', {
  args: Schema.Struct({
    account: Schema.String,
    id: Schema.String,
    change: Change,
  }),
  run: ({ account, id, change: chosen }) =>
    Effect.gen(function* () {
      const phone = yield* Phone;
      yield* phone.feel('tap');
      return yield* Effect.flatMap(Cloud, (cloud) =>
        cloud.change(account, chosen),
      ).pipe(
        Effect.as({ _tag: 'ChangeEnded' as const, id, reason: null }),
        Effect.catch((refused) =>
          Effect.as(phone.feel('failure'), {
            _tag: 'ChangeEnded' as const,
            id,
            reason: refused.reason,
          }),
        ),
      );
    }),
});

const GROUPING = 'grouping';

const encodeGrouping = Schema.encodeEffect(GroupingRow.entity);

interface Kept {
  readonly account: string;
  readonly grouping: Grouping;
}

const keeping = Replica.mutation('Computers.keepGrouping', {
  uses: [Listing],
  into: ({ account }: Kept) => [Listing.at(account)],
  run: ({ grouping }: Kept) =>
    Effect.flatMap(nextUlid, (_u) =>
      encodeGrouping({
        value: { id: GROUPING, by: grouping },
        meta: {
          _e: GroupingRow.name,
          _v: GroupingRow.latestVersion,
          _u,
          _d: false,
        },
      }),
    ).pipe(
      Effect.map((wire) => [wire as Wire]),
      Effect.orDie,
    ),
});

export const keepGrouping = Command.make('keepGrouping', {
  args: Schema.Struct({ account: Schema.String, grouping: Grouping }),
  run: (args) =>
    keeping(args).pipe(
      Effect.asVoid,
      Effect.catch((error) =>
        Effect.logWarning('Could not keep how Computers are grouped', error),
      ),
    ),
});
