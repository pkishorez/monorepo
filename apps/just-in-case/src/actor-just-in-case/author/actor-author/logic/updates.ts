import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { signIn, signOut } from './commands.ts';
import type { AuthorShape } from './shared/index.ts';

export const init: InitOf<typeof AuthorShape> = () => ({
  state: { _tag: 'Checking' },
});

export const updates: UpdatesOf<typeof AuthorShape> = {
  AccountsChanged: ({ who, checking }, { state }) => {
    if (who !== null)
      return {
        state: {
          _tag: 'SignedIn',
          who,
          signingOut:
            state._tag === 'SignedIn' &&
            state.who.id === who.id &&
            state.signingOut,
        },
      };
    if (checking) return { state: { _tag: 'Checking' } };
    return {
      state: {
        _tag: 'SignedOut',
        busy: state._tag === 'SignedOut' && state.busy,
        failed: state._tag === 'SignedOut' ? state.failed : null,
      },
    };
  },
};

export const signedOutUpdates: UpdatesOf<typeof AuthorShape, 'SignedOut'> = {
  SignInChosen: (_, { state }) =>
    state.busy
      ? {}
      : {
          state: { ...state, busy: true, failed: null },
          command: signIn({}),
        },
  SignInEnded: ({ failed }, { state }) => ({
    state: { ...state, busy: false, failed },
  }),
};

export const signedInUpdates: UpdatesOf<typeof AuthorShape, 'SignedIn'> = {
  SignOutChosen: (_, { state }) =>
    state.signingOut
      ? {}
      : {
          state: { ...state, signingOut: true },
          command: signOut({ id: state.who.id }),
        },
  SignOutEnded: (_, { state }) => ({ state: { ...state, signingOut: false } }),
};
