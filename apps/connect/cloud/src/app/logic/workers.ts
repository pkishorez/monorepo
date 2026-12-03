import { Effect, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { Accounts, type AccountsState } from '@kestack/auth-toolkit/client';
import type { InstanceOf, WorkersOf } from '@kestack/kabuki/types';
import { ComputerApi } from '@kestack/connect/computer';
import { type InstanceStatuses, statusOf } from '@kestack/connect-plugin';
import type { Listings } from '@kestack/connect-registry';
import { Network } from '../../services/network/contract/index.ts';
import { Plugins } from '../../services/plugins/contract/index.ts';
import { Reach } from '../../services/reach/contract/index.ts';
import {
  type Device,
  landingOf,
  LIST_EVERY,
  LOCAL_INSTANCE,
  type LocalPlugin,
  openedOf,
  reachable,
  SavedComputers,
  SavedPlugins,
  savedOf,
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

const targetsOf = (self: InstanceOf<typeof Device>) => {
  const saved = savedOf(self);
  return (saved.computers ?? []).flatMap((computer) =>
    computer.url !== null && reachable(saved, computer)
      ? [{ id: computer.id, url: computer.url, key: computer.key }]
      : [],
  );
};

const targetKey = (target: { id: string; url: string; key: string }) =>
  `${target.id} ${target.url} ${target.key}`;

const localsOf = (
  listings: Listings,
  statuses: InstanceStatuses,
): ReadonlyArray<LocalPlugin> =>
  listings.map(({ name, about, hash, ui }) => ({
    name,
    about,
    hash,
    ui,
    status: statusOf(statuses, name, LOCAL_INSTANCE),
  }));

export const signedInWorkers: WorkersOf<typeof Device, 'SignedIn'> = {
  locals: {
    each: (self) => targetsOf(self).map(targetKey),
    run: (self, key) =>
      Effect.gen(function* () {
        const target = targetsOf(yield* self.get).find(
          (each) => targetKey(each) === key,
        );
        if (target === undefined) return;
        const plugins = yield* Plugins;
        const reach = yield* Reach;
        const protocol = yield* Layer.build(reach.computer(target));
        const computer = yield* RpcClient.make(ComputerApi).pipe(
          Effect.provideContext(protocol),
        );
        yield* Stream.zipLatestWith(
          plugins.listed(target),
          computer.Statuses(),
          localsOf,
        ).pipe(
          Stream.runForEach((listed) =>
            self.send({
              _tag: 'LocalsListed',
              computer: target.id,
              plugins: listed,
            }),
          ),
        );
      }).pipe(
        Effect.scoped,
        Effect.ignore,
        Effect.catchDefect(() => Effect.void),
        Effect.andThen(Effect.sleep(LIST_EVERY)),
        Effect.forever,
      ),
  },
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
