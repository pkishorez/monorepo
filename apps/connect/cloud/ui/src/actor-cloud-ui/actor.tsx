import { Actor } from '@kestack/kabuki';
import { View, useChildren } from '@kestack/kabuki/react';
import {
  ConnectScreen,
  ConnectScreenView,
  isOpeningLong,
  loadingLine,
  openingPart,
  openingStep,
} from './children/actor-connect-screen/index.ts';
import {
  addAccount,
  check,
  clear,
  followReduceMotion,
  signIn,
  signOut,
  switchTo,
  tidy,
  watchAccounts,
} from './effects.ts';
import { CloudUiShape } from './shape.ts';
import { isStillThere, waitingLine } from './shared/index.ts';
import type { Who } from './shared/index.ts';
import { Body } from './view/index.ts';

const signedIn = (who: Who, problem: string | null = null) =>
  ({ _tag: 'SignedIn', who, asked: null, problem }) as const;

export const CloudUi = CloudUiShape.build({
  init: ({ startsCovered }) => ({
    model: { startsCovered, signedIn: null },
    state: { _tag: 'Checking', isNew: false },
  }),
  workers: {
    accounts: { run: watchAccounts },
    reduceMotion: { run: followReduceMotion },
    check: {
      while: ({ state }) =>
        state._tag === 'Checking' ||
        (state._tag === 'Unchecked' && state.isTrying),
      run: check,
    },
    tidy: {
      each: ({ model: { signedIn }, state }) =>
        signedIn === null || state._tag === 'Clearing'
          ? []
          : [signedIn.join(' ')],
      run: tidy,
    },
  },
  on: { AccountsSeen: ({ ids }) => ({ model: { signedIn: ids } }) },
  states: {
    Checking: {
      on: {
        NobodyRemembered: () => ({
          state: { _tag: 'Checking', isNew: true },
        }),
        CheckFailed: ({ why }) => ({
          state: { _tag: 'Unchecked', why, isTrying: false },
        }),
        SignedInSeen: ({ who }) => ({ state: signedIn(who) }),
        SignedOutSeen: () => ({
          state: { _tag: 'SignedOut', why: null, notCleared: null },
        }),
      },
    },
    Unchecked: {
      on: {
        CheckFailed: ({ why }) => ({
          state: { _tag: 'Unchecked', why, isTrying: false },
        }),
        SignedInSeen: ({ who }) => ({ state: signedIn(who) }),
        SignedOutSeen: () => ({
          state: { _tag: 'SignedOut', why: null, notCleared: null },
        }),
        CheckAsked: (_, { state }) => ({
          state: { ...state, isTrying: true },
        }),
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
        SignedOutSeen: (_, { state: { who } }) => ({
          state: { _tag: 'Clearing', leaving: who.accounts, next: null },
        }),
        AccountAsked: ({ ask }, { state }) => {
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
                },
              };
          }
        },
        AccountChanged: ({ problem }, { state }) => ({
          state: { ...state, asked: null, problem },
        }),
      },
      children: {
        connectScreen: Actor.child(ConnectScreen, {
          each: ({ state }) => [state.who],
          key: ({ account }) => account.email,
          props: ({ row, state: { problem } }) => ({ ...row, problem }),
          emits: {
            AccountAsked: ({ ask }) => ({ _tag: 'AccountAsked', ask }),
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
                  next: who,
                },
              },
        SignedOutSeen: (_, { state: { who, isAll } }) => ({
          state: {
            _tag: 'Clearing',
            leaving: isAll ? who.accounts : [who.account],
            next: null,
          },
        }),
        SignOutFailed: ({ why }, { state: { who } }) => ({
          state: signedIn(who, `You are still signed in: ${why}`),
        }),
      },
    },
    Clearing: {
      workers: { clear: { run: clear } },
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

const NONE = [] as const;

export const CloudUiView = View.make(CloudUi, (self) => {
  const connectScreen =
    self._tag === 'SignedIn' ? self.children.connectScreen : NONE;
  const [line = null] = useChildren(connectScreen, loadingLine);
  const [step = 'finding'] = useChildren(connectScreen, openingStep);
  const [part = null] = useChildren(connectScreen, openingPart);
  const [isLong = false] = useChildren(connectScreen, isOpeningLong);
  return (
    <Body
      {...self}
      loading={waitingLine(self) ?? line}
      step={step}
      part={part}
      isLong={isLong}
      connectScreen={connectScreen.map((one) => (
        <ConnectScreenView key={one.key} instance={one} />
      ))}
    />
  );
});
