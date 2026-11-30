import { Effect, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Network } from '../../services/network/contract/index.ts';
import {
  type Device,
  openedOf,
  SavedComputers,
  SavedPlugins,
  signedInAs,
  signedInIds,
} from './shared/index.ts';

export const workers: WorkersOf<typeof Device> = {
  account: {
    run: (self) =>
      Effect.flatMap(Accounts, ({ state }) =>
        Stream.runForEach(state, (now) => {
          const account = signedInAs(now);
          return self.send({
            _tag: 'AccountChanged',
            who:
              account === null
                ? null
                : { id: account.id, name: account.name, email: account.email },
            signedIn: signedInIds(now),
          });
        }),
      ),
  },
};

export const data = {
  computers: SavedComputers.follow(openedOf),
  plugins: SavedPlugins.follow(openedOf),
  online: {
    read: ({
      set,
    }: {
      readonly set: (online: boolean) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Network, ({ online }) => Stream.runForEach(online, set)),
  },
};
