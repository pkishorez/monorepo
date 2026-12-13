import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Cloud } from '../../../../../../services/cloud/contract/index.ts';
import { Phone } from '../../../../../../services/phone/contract/index.ts';
import {
  Change,
  keepAccepted,
  Permissions,
} from '../../../logic/shared/index.ts';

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

export const accept = Command.make('accept', {
  args: Schema.Struct({
    account: Schema.String,
    plugin: Schema.String,
    permissions: Permissions,
  }),
  run: keepAccepted,
});
