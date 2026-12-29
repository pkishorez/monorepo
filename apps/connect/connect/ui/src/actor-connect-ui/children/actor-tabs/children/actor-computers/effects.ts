import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import {
  KnownApps,
  KnownComputers,
  KnownNews,
  switchHaptics,
} from '../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { CloudUi } from '../../../../../services/cloud-ui/contract/index.ts';
import { AccountAsked } from '../../../../shared/index.ts';
import type { ComputersShape } from './shape.ts';

export const tellToCheck = Command.make('tellToCheck', {
  args: Schema.Struct({
    computers: Schema.Array(
      Schema.Struct({ address: Schema.String, key: Schema.String }),
    ),
  }),
  run: ({ computers }) =>
    Effect.flatMap(ConnectServer, ({ cloud }) =>
      Effect.forEach(computers, (at) => Effect.ignore(cloud.check(at)), {
        concurrency: 'unbounded',
        discard: true,
      }),
    ),
});

export const reload = (self: SelfOf<typeof ComputersShape>) =>
  Effect.gen(function* () {
    const { props } = yield* self.get;
    const which = { account: props.account.id };
    yield* Effect.all(
      [
        KnownComputers.effect.latest(which),
        KnownApps.effect.latest(which),
        KnownNews.effect.latest(which),
      ],
      { concurrency: 'unbounded', discard: true },
    );
    yield* (yield* CloudUi).release.check;
  }).pipe(
    Effect.ignoreCause({ log: true }),
    Effect.andThen(self.send({ _tag: 'Reloaded' })),
  );

export const keepHaptics = Command.make('keepHaptics', {
  args: Schema.Struct({ isOn: Schema.Boolean }),
  run: ({ isOn }) => switchHaptics(isOn).pipe(Effect.ignore({ log: true })),
});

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
