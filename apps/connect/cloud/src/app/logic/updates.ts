import { Router } from '@kestack/kabuki/routing';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  addPlugin,
  forget,
  retry,
  signInWithGoogle,
  switchTo,
} from './commands.ts';
import { type Device, routeOf, type Who } from './shared/index.ts';

export const init: InitOf<typeof Device> = () => ({
  model: { who: null, signedIn: [], heard: false, opened: 0, locals: {} },
  state: { _tag: 'Opening' },
});

const screenFor = (
  who: Who | null,
  signedIn: ReadonlyArray<string> | null,
  others: ReadonlyArray<Who>,
  { model, state }: InstanceOf<typeof Device>,
) => {
  if (who !== null)
    return state._tag === 'SignedIn' && who.id === model.who?.id
      ? state
      : { _tag: 'SignedIn' as const, adding: null, addFailed: null };
  if (signedIn === null) return { _tag: 'Opening' as const };
  return {
    _tag: 'SignedOut' as const,
    accounts: others,
    busy: state._tag === 'SignedOut' ? state.busy : null,
    failed: state._tag === 'SignedOut' ? state.failed : null,
  };
};

export const updates: UpdatesOf<typeof Device> = {
  AccountChanged: ({ who, signedIn, others }, self) => {
    const gone =
      signedIn === null
        ? []
        : self.model.signedIn.filter((id) => !signedIn.includes(id));
    return {
      model: { who, heard: true, ...(signedIn === null ? {} : { signedIn }) },
      state: screenFor(who, signedIn, others, self),
      ...(gone.length > 0 ? { command: forget({ accounts: gone }) } : {}),
    };
  },
  Cleared: (_, { model }) => ({ model: { opened: model.opened + 1 } }),
  Retried: () => ({ command: retry({}) }),
  Picked: ({ place }) => ({ command: Router.push(routeOf(place)) }),
  LocalsListed: ({ computer, plugins }, { model }) => ({
    model: { locals: { ...model.locals, [computer]: plugins } },
  }),
};

export const signedOutUpdates: UpdatesOf<typeof Device, 'SignedOut'> = {
  GoogleChosen: (_, { state }) =>
    state.busy !== null
      ? {}
      : {
          state: { ...state, busy: 'google', failed: null },
          command: signInWithGoogle({}),
        },
  AccountChosen: ({ id }, { state }) =>
    state.busy !== null && state.busy !== 'google'
      ? {}
      : {
          state: { ...state, busy: id, failed: null },
          command: switchTo({ id }),
        },
  SignInEnded: ({ failed }, { state }) => ({
    state: { ...state, busy: null, failed },
  }),
};

export const signedInUpdates: UpdatesOf<typeof Device, 'SignedIn'> = {
  Landed: ({ place }) => ({ command: Router.replace(routeOf(place)) }),
  AddChosen: ({ plugin, computer }, { model, state }) =>
    state.adding !== null || model.who === null
      ? {}
      : {
          state: { ...state, adding: { plugin, computer }, addFailed: null },
          command: addPlugin({ account: model.who.id, computer, plugin }),
        },
  AddEnded: ({ account, plugin, failed }, { model, state }) =>
    account !== model.who?.id
      ? {}
      : {
          state: {
            ...state,
            adding: null,
            addFailed: failed === null ? null : { plugin, reason: failed },
          },
        },
};
