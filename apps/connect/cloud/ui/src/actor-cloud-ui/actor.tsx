import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Connections } from './children/actor-connections/index.ts';
import { Tabs, TabsView } from './children/actor-tabs/index.ts';
import { check, signIn, signOut, watchAccounts } from './effects.ts';
import { CloudUiShape } from './shape.ts';
import { withConnection } from './shared/index.ts';
import type { Account } from './shared/index.ts';
import { Body } from './view/index.ts';

const signedIn = (account: Account) =>
  ({ _tag: 'SignedIn', account, connections: {}, notSignedOut: null }) as const;

export const CloudUi = CloudUiShape.build({
  init: () => ({ state: { _tag: 'Checking' } }),
  workers: { accounts: { run: watchAccounts } },
  states: {
    Checking: {
      workers: { check: { run: check } },
      on: {
        CheckFailed: ({ why }) => ({ state: { _tag: 'Unchecked', why } }),
        SignedInSeen: ({ account }) => ({
          state: signedIn(account),
        }),
        SignedOutSeen: () => ({ state: { _tag: 'SignedOut', why: null } }),
      },
    },
    Unchecked: {
      on: {
        SignedInSeen: ({ account }) => ({
          state: signedIn(account),
        }),
        SignedOutSeen: () => ({ state: { _tag: 'SignedOut', why: null } }),
        CheckAsked: () => ({ state: { _tag: 'Checking' } }),
      },
    },
    SignedOut: {
      on: {
        SignedInSeen: ({ account }) => ({
          state: signedIn(account),
        }),
        SignInAsked: () => ({ state: { _tag: 'SigningIn' } }),
      },
    },
    SigningIn: {
      workers: { signIn: { run: signIn } },
      on: {
        SignedInSeen: ({ account }) => ({
          state: signedIn(account),
        }),
        SignInEnded: ({ why }) => ({ state: { _tag: 'SignedOut', why } }),
      },
    },
    SignedIn: {
      on: {
        SignedInSeen: ({ account }, { state }) => ({
          state:
            account.id === state.account.id
              ? { ...state, account, notSignedOut: null }
              : signedIn(account),
        }),
        SignedOutSeen: () => ({ state: { _tag: 'SignedOut', why: null } }),
        ConnectionSaid: ({ computerId, connection }, { state }) => ({
          state: {
            ...state,
            connections: withConnection(
              state.connections,
              computerId,
              connection,
            ),
          },
        }),
        SignOutAsked: (_, { state: { account } }) => ({
          state: { _tag: 'SigningOut', account },
        }),
      },
      children: {
        connections: Actor.child(Connections, {
          each: ({ state }) => [state.account],
          key: ({ email }) => email,
          props: ({ row, state: { connections } }) => ({
            account: row,
            connections,
          }),
          emits: {
            Said: ({ computerId, connection }) => ({
              _tag: 'ConnectionSaid',
              computerId,
              connection,
            }),
          },
        }),
        tabs: Actor.child(Tabs, {
          each: ({ state }) => [state.account],
          key: ({ email }) => email,
          props: ({ row, state: { connections } }) => ({
            account: row,
            connections,
          }),
          emits: { SignOutAsked: () => ({ _tag: 'SignOutAsked' }) },
        }),
      },
    },
    SigningOut: {
      workers: { signOut: { run: signOut } },
      on: {
        SignedInSeen: ({ account }) => ({
          state: { _tag: 'SigningOut', account },
        }),
        SignedOutSeen: () => ({ state: { _tag: 'SignedOut', why: null } }),
        SignOutFailed: ({ why }, { state: { account } }) => ({
          state: { ...signedIn(account), notSignedOut: why },
        }),
      },
    },
  },
});

export const CloudUiView = View.make(CloudUi, (self) => (
  <Body
    {...self}
    tabs={
      self._tag === 'SignedIn'
        ? self.children.tabs.map((one) => (
            <TabsView key={one.key} instance={one} />
          ))
        : null
    }
  />
));
