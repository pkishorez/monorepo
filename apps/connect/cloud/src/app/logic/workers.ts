import { Effect, Stream } from 'effect';
import { Accounts, type AccountsState } from '@kestack/auth-toolkit/client';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Network } from '../../services/network/contract/index.ts';
import {
  type Device,
  landingOf,
  openedOf,
  SavedComputers,
  SavedPlugins,
  signedInAs,
  signedInIds,
} from './shared/index.ts';

const othersOf = (state: AccountsState) =>
  state._tag === 'SignedOut'
    ? state.accounts.map(({ id, name, email }) => ({ id, name, email }))
    : [];

const RECHECK_EVERY = '5 seconds';

export const openingWorkers: WorkersOf<typeof Device, 'Opening'> = {
  recheck: {
    run: () =>
      Effect.flatMap(Accounts, ({ check }) =>
        Effect.ignore(check).pipe(Effect.delay(RECHECK_EVERY), Effect.forever),
      ),
  },
};

export const signedInWorkers: WorkersOf<typeof Device, 'SignedIn'> = {
  land: {
    while: (self) =>
      self.props.route.page?._tag === 'Start' && landingOf(self) !== null,
    run: (self) =>
      Effect.flatMap(self.get, (now) => {
        const place = landingOf(now);
        return place === null
          ? Effect.void
          : self.send({ _tag: 'Landed', place });
      }),
  },
};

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
            others: othersOf(now),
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
