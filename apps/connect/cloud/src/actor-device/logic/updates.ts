import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { signInWithGoogle, signOut, switchTo } from './commands.ts';
import type { DeviceShape } from './shared/index.ts';

export const init: InitOf<typeof DeviceShape> = () => ({
  state: { _tag: 'Checking' },
});

export const updates: UpdatesOf<typeof DeviceShape> = {
  AccountsChanged: ({ active, verified, others }, { state }) => {
    if (active !== null)
      return {
        state: {
          _tag: 'SignedIn',
          active,
          verified,
          others: others ?? [],
          signingOut:
            state._tag === 'SignedIn' &&
            state.active.id === active.id &&
            state.signingOut,
        },
      };
    if (others === null) return { state: { _tag: 'Checking' } };
    return {
      state: {
        _tag: 'SignedOut',
        accounts: others,
        busy: state._tag === 'SignedOut' ? state.busy : null,
        failed: state._tag === 'SignedOut' ? state.failed : null,
      },
    };
  },
};

export const signedOutUpdates: UpdatesOf<typeof DeviceShape, 'SignedOut'> = {
  GoogleChosen: (_, { state }) =>
    state.busy !== null
      ? {}
      : {
          state: { ...state, busy: 'google', failed: null },
          command: signInWithGoogle({}),
        },
  AccountChosen: ({ id }, { state }) =>
    state.busy !== null
      ? {}
      : {
          state: { ...state, busy: id, failed: null },
          command: switchTo({ id }),
        },
  SignInEnded: ({ failed }, { state }) => ({
    state: { ...state, busy: null, failed },
  }),
};

export const signedInUpdates: UpdatesOf<typeof DeviceShape, 'SignedIn'> = {
  SignOutChosen: (_, { state }) =>
    state.signingOut
      ? {}
      : {
          state: { ...state, signingOut: true },
          command: signOut({ id: state.active.id }),
        },
  SignOutEnded: (_, { state }) => ({ state: { ...state, signingOut: false } }),
};
