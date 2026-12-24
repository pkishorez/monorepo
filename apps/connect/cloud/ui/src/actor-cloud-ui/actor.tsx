import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Connections } from './children/actor-connections/index.ts';
import { Files } from './children/actor-files/index.ts';
import { Tabs, TabsView } from './children/actor-tabs/index.ts';
import {
  addAccount,
  check,
  clearDevice,
  signIn,
  signOut,
  switchTo,
  watchAccounts,
} from './effects.ts';
import { CloudUiShape } from './shape.ts';
import { isStillThere, withConnection } from './shared/index.ts';
import type { Who } from './shared/index.ts';
import { Body } from './view/index.ts';

const signedIn = (who: Who, problem: string | null = null) =>
  ({
    _tag: 'SignedIn',
    who,
    connections: {},
    downloads: [],
    asked: null,
    problem,
  }) as const;

export const CloudUi = CloudUiShape.build({
  init: () => ({ state: { _tag: 'Checking' } }),
  workers: { accounts: { run: watchAccounts } },
  states: {
    Checking: {
      workers: { check: { run: check } },
      on: {
        CheckFailed: ({ why }) => ({ state: { _tag: 'Unchecked', why } }),
        SignedInSeen: ({ who }) => ({ state: signedIn(who) }),
        SignedOutSeen: () => ({
          state: { _tag: 'SignedOut', why: null, notCleared: null },
        }),
      },
    },
    Unchecked: {
      on: {
        SignedInSeen: ({ who }) => ({ state: signedIn(who) }),
        SignedOutSeen: () => ({
          state: { _tag: 'SignedOut', why: null, notCleared: null },
        }),
        CheckAsked: () => ({ state: { _tag: 'Checking' } }),
      },
    },
    SignedOut: {
      on: {
        SignedInSeen: ({ who }) => ({ state: signedIn(who) }),
        SignInAsked: () => ({ state: { _tag: 'SigningIn' } }),
      },
    },
    SigningIn: {
      workers: { signIn: { run: signIn } },
      on: {
        SignedInSeen: ({ who }) => ({ state: signedIn(who) }),
        SignInEnded: ({ why }) => ({
          state: { _tag: 'SignedOut', why, notCleared: null },
        }),
      },
    },
    SignedIn: {
      workers: {
        addAccount: {
          while: ({ state }) => state.asked?._tag === 'Add',
          run: addAccount,
        },
        switchTo: {
          each: ({ state }) =>
            state.asked?._tag === 'SwitchTo' ? [state.asked.id] : [],
          run: switchTo,
        },
      },
      on: {
        SignedInSeen: ({ who }, { state }) => ({
          state:
            who.account.id === state.who.account.id
              ? { ...state, who }
              : { ...signedIn(who), asked: state.asked },
        }),
        SignedOutSeen: () => ({
          state: { _tag: 'SignedOut', why: null, notCleared: null },
        }),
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
        DownloadsTold: ({ downloads }, { state }) => ({
          state: { ...state, downloads },
        }),
        AccountAsked: ({ ask, apps }, { state }) => {
          switch (ask._tag) {
            case 'Add':
            case 'SwitchTo':
              return { state: { ...state, asked: ask, problem: null } };
            case 'SignOut':
            case 'SignOutAll':
              return {
                state: {
                  _tag: 'SigningOut',
                  who: state.who,
                  isAll: ask._tag === 'SignOutAll',
                  apps,
                },
              };
          }
        },
        AccountChanged: ({ problem }, { state }) => ({
          state: { ...state, asked: null, problem },
        }),
      },
      children: {
        connections: Actor.child(Connections, {
          each: ({ state }) => [state.who],
          key: ({ account }) => account.email,
          props: ({ row: { account }, state: { connections } }) => ({
            account,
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
        files: Actor.child(Files, {
          each: ({ state }) => [state.who],
          key: ({ account }) => account.email,
          props: ({ row: { account }, state: { connections } }) => ({
            account,
            connections,
          }),
          emits: {
            Told: ({ downloads }) => ({ _tag: 'DownloadsTold', downloads }),
          },
        }),
        tabs: Actor.child(Tabs, {
          each: ({ state }) => [state.who],
          key: ({ account }) => account.email,
          props: ({ row, state: { connections, downloads } }) => ({
            ...row,
            connections,
            downloads,
          }),
          emits: {
            AccountAsked: ({ ask, apps }) => ({
              _tag: 'AccountAsked',
              ask,
              apps,
            }),
          },
        }),
      },
    },
    SigningOut: {
      workers: { signOut: { run: signOut } },
      on: {
        SignedInSeen: ({ who }, { state }) =>
          isStillThere(who, state.who)
            ? {}
            : {
                state: {
                  _tag: 'Clearing',
                  leaving: [state.who.account],
                  apps: state.apps,
                  next: who,
                },
              },
        SignedOutSeen: (_, { state: { who, isAll, apps } }) => ({
          state: {
            _tag: 'Clearing',
            leaving: isAll ? who.accounts : [who.account],
            apps,
            next: null,
          },
        }),
        SignOutFailed: ({ why }, { state: { who } }) => ({
          state: signedIn(who, `You are still signed in: ${why}`),
        }),
      },
    },
    Clearing: {
      workers: { clear: { run: clearDevice } },
      on: {
        SignedInSeen: ({ who }, { state }) => ({
          state: { ...state, next: who },
        }),
        SignedOutSeen: (_, { state }) => ({ state: { ...state, next: null } }),
        Cleared: ({ why }, { state: { leaving, next } }) => ({
          state:
            next === null
              ? { _tag: 'SignedOut', why: null, notCleared: why }
              : signedIn(
                  next,
                  why === null
                    ? null
                    : `Some data of ${leaving.map(({ email }) => email).join(', ')} is still on this device: ${why}`,
                ),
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
