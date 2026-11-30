import { Effect, Stream } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Network } from '../../services/network/contract/index.ts';
import {
  type Device,
  openedOf,
  SavedComputers,
  SavedPlugins,
} from './shared/index.ts';

export const workers: WorkersOf<typeof Device> = {
  account: {
    run: (self) =>
      Effect.flatMap(Accounts, ({ state }) =>
        Stream.runForEach(state, (now) =>
          self.send({
            _tag: 'AccountChanged',
            who:
              now._tag === 'SignedIn'
                ? {
                    id: now.active.id,
                    name: now.active.name,
                    email: now.active.email,
                  }
                : null,
          }),
        ),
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
