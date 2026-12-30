import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { CloudUi } from '../../../../../../../services/cloud-ui/contract/index.ts';
import { AccountAsked } from '../../../../../../shared/index.ts';

export const changeAccounts = Command.make('changeAccounts', {
  args: AccountAsked,
  run: ({ ask }) =>
    Effect.gen(function* () {
      const { accounts } = yield* CloudUi;
      switch (ask._tag) {
        case 'Add':
          return yield* accounts.add;
        case 'SwitchTo':
          return yield* accounts.switchTo(ask.id);
        case 'SignOut':
          return yield* accounts.signOut;
        case 'SignOutAll':
          return yield* accounts.signOutAll;
      }
    }).pipe(Effect.ignore({ log: true })),
});
