import { Effect, Stream } from 'effect';
import {
  Accounts,
  type AccountsState,
} from '../../services/accounts/contract/index.ts';
import type { WorkersOf } from '@kestack/kabuki/types';
import { Network } from '../../services/network/contract/index.ts';
import { Pages } from '../../services/pages/contract/index.ts';
import { Phone } from '../../services/phone/contract/index.ts';
import { backTo, type DeviceShape, type Who } from './shared/index.ts';

const RECHECK_EVERY = '5 seconds';

const whoOf = ({
  id,
  name,
  email,
  image,
}: {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly image?: string | null;
}): Who => ({ id, name, email, image: image ?? null });

const changeOf = (now: AccountsState) => {
  switch (now._tag) {
    case 'Checking':
      return {
        active: now.last ? whoOf(now.last) : null,
        verified: false,
        others: null,
      };
    case 'SignedIn':
      return {
        active: whoOf(now.active),
        verified: true,
        others: now.accounts
          .filter(({ id }) => id !== now.active.id)
          .map(whoOf),
      };
    case 'SignedOut':
      return { active: null, verified: true, others: now.accounts.map(whoOf) };
  }
};

export const workers: WorkersOf<typeof DeviceShape> = {
  accounts: {
    run: (self) =>
      Effect.flatMap(Accounts, ({ state }) =>
        Stream.runForEach(state, (now) =>
          self.send({ _tag: 'AccountsChanged', ...changeOf(now) }),
        ),
      ),
  },
};

const recheck = () =>
  Effect.flatMap(Accounts, ({ check }) =>
    Effect.ignore(check).pipe(Effect.delay(RECHECK_EVERY), Effect.forever),
  );

export const checkingWorkers: WorkersOf<typeof DeviceShape, 'Checking'> = {
  recheck: { run: recheck },
};

export const signingInWorkers: WorkersOf<typeof DeviceShape, 'SigningIn'> = {
  launched: { run: () => Effect.flatMap(Phone, (phone) => phone.shown) },
};

export const signedInWorkers: WorkersOf<typeof DeviceShape, 'SignedIn'> = {
  verify: { while: ({ state }) => !state.verified, run: recheck },
  back: {
    while: ({ state }) => state.verified,
    run: () =>
      Effect.gen(function* () {
        const pages = yield* Pages;
        const asked = yield* pages.back;
        const to = asked === null ? null : backTo(asked.to, asked.hub);
        if (to !== null) yield* pages.open(to);
      }),
  },
};

export const data = {
  online: {
    read: ({
      set,
    }: {
      readonly set: (online: boolean) => Effect.Effect<void>;
    }) =>
      Effect.flatMap(Network, ({ online }) => Stream.runForEach(online, set)),
  },
};
