import { Actor } from '@kestack/kabuki';
import { Router } from '@kestack/kabuki/next/routing';
import { View } from '@kestack/kabuki/react';
import { Layer } from 'effect';
import { Replicas } from '@kestack/std-toolkit/replica';
import { Account, AccountView } from './children/actor-account/index.ts';
import {
  AskedKeys,
  AskedModels,
  AskedProviders,
  asking,
} from './children/actor-account/children/actor-settings/children/actor-computer-list/children/actor-computer-page/index.ts';
import { HubUpdate } from './children/actor-hub-update/index.ts';
import {
  checkingWorkers,
  data,
  init,
  signedInUpdates,
  signedInWorkers,
  signingInUpdates,
  signingInWorkers,
  updates,
  workers,
} from './logic/index.ts';
import { DeviceShape, Listing, peopleOf } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Device = DeviceShape.build({
  init,
  on: updates,
  workers,
  data,
  provides: {
    capabilities: [Listing, AskedProviders, AskedModels, AskedKeys],
    layer: () => Layer.merge(Replicas.layer([Listing]), asking),
  },
  children: { update: Actor.child(HubUpdate) },
  states: {
    Checking: { workers: checkingWorkers },
    SigningIn: { on: signingInUpdates, workers: signingInWorkers },
    SignedIn: {
      on: signedInUpdates,
      workers: signedInWorkers,
      children: {
        account: Actor.child(Account, {
          key: ({ state }) => state.active.id,
          input: ({ state }) => ({ id: state.active.id }),
          props: ({ state }) => peopleOf(state),
          emits: {
            AccountChosen: ({ id }) => ({ _tag: 'AccountChosen', id }),
            GoogleChosen: () => ({ _tag: 'GoogleChosen' }),
            SignOutChosen: () => ({ _tag: 'SignOutChosen' }),
            SignOutAllChosen: () => ({ _tag: 'SignOutAllChosen' }),
          },
        }),
      },
    },
  },
});

export const DeviceView = View.make(Device, (self) => (
  <div {...self.root}>
    <Body
      {...self}
      account={
        self._tag === 'SignedIn' ? (
          <AccountView instance={self.children.account} />
        ) : null
      }
    />
    <Router.Outlet />
  </div>
));
