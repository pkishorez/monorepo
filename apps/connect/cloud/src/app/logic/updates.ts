import { Router } from '@kestack/kabuki/routing';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { forget, retry, signInWithGoogle, switchTo } from './commands.ts';
import { type Device, routeOf, type Who } from './shared/index.ts';

export const init: InitOf<typeof Device> = () => ({
  model: { who: null, signedIn: [], heard: false, opened: 0 },
  state: { _tag: 'Opening' },
});

const screenFor = (
  who: Who | null,
  signedIn: ReadonlyArray<string> | null,
  others: ReadonlyArray<Who>,
  { state }: InstanceOf<typeof Device>,
) => {
  if (who !== null) return { _tag: 'SignedIn' as const };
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
