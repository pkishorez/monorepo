import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  pruneAccounts,
  signInWithGoogle,
  signOut,
  signOutAll,
  switchTo,
} from './commands.ts';
import type { DeviceShape, Who } from './shared/index.ts';

type State = InstanceOf<typeof DeviceShape>['state'];

const idsOf = (people: ReadonlyArray<Who>) => people.map(({ id }) => id);

const confirmedOf = (state: State) => {
  switch (state._tag) {
    case 'Checking':
      return null;
    case 'SignedIn':
      return state.verified ? [state.active.id, ...idsOf(state.others)] : null;
    case 'SignedOut':
      return idsOf(state.accounts);
  }
};

const sameIds = (
  one: ReadonlyArray<string> | null,
  other: ReadonlyArray<string> | null,
) =>
  one !== null &&
  other !== null &&
  [...one].sort().join() === [...other].sort().join();

const signedOutUnasked = (was: State, now: State) =>
  now._tag === 'SignedOut' &&
  was._tag === 'SignedIn' &&
  was.verified &&
  was.busy !== was.active.id &&
  was.busy !== 'all';

const prunedTo = (was: State, now: State) => {
  const keep = signedOutUnasked(was, now) ? null : confirmedOf(now);
  return keep === null || sameIds(keep, confirmedOf(was))
    ? {}
    : { command: pruneAccounts({ keep }) };
};

const changedTo = (was: State, now: State) => ({
  state: now,
  ...prunedTo(was, now),
});

export const init: InitOf<typeof DeviceShape> = () => ({
  state: { _tag: 'Checking' },
});

export const updates: UpdatesOf<typeof DeviceShape> = {
  AccountsChanged: ({ active, verified, others }, { state }) => {
    if (active !== null)
      return changedTo(state, {
        _tag: 'SignedIn',
        active,
        verified,
        others: others ?? [],
        ...(state._tag === 'SignedIn' && state.active.id === active.id
          ? { busy: state.busy, failed: state.failed }
          : { busy: null, failed: null }),
      });
    if (others === null) return { state: { _tag: 'Checking' } };
    return changedTo(state, {
      _tag: 'SignedOut',
      accounts: others,
      busy: state._tag === 'SignedOut' ? state.busy : null,
      failed: state._tag === 'SignedOut' ? state.failed : null,
    });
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
  GoogleChosen: (_, { state }) =>
    state.busy !== null
      ? {}
      : {
          state: { ...state, busy: 'google', failed: null },
          command: signInWithGoogle({}),
        },
  AccountChosen: ({ id }, { state }) =>
    state.busy !== null ||
    id === state.active.id ||
    !state.others.some((other) => other.id === id)
      ? {}
      : {
          state: { ...state, busy: id, failed: null },
          command: switchTo({ id }),
        },
  SignOutChosen: (_, { state }) =>
    state.busy !== null
      ? {}
      : {
          state: { ...state, busy: state.active.id, failed: null },
          command: signOut({ id: state.active.id }),
        },
  SignOutAllChosen: (_, { state }) =>
    state.busy !== null
      ? {}
      : {
          state: { ...state, busy: 'all', failed: null },
          command: signOutAll({}),
        },
  SignInEnded: ({ failed }, { state }) => ({
    state: { ...state, busy: null, failed },
  }),
  SignOutEnded: (_, { state }) => ({ state: { ...state, busy: null } }),
};
