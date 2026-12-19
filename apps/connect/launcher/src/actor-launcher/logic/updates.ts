import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Attempt, LauncherShape } from './shared/index.ts';

const first: Attempt = { number: 0, after: 0 };

const next = ({ number }: Attempt, after: number): Attempt => ({
  number: number + 1,
  after,
});

const nothingKnown = {
  wanted: null,
  downloaded: null,
  downloadFailed: null,
  connect: null,
  told: null,
  look: first,
  checkIn: first,
  download: first,
  signOut: first,
};

export const init: InitOf<typeof LauncherShape> = (input) => ({
  model: { ...input, computerId: null, ...nothingKnown },
  state: { _tag: 'Recovering', why: null },
});

export const recoveringUpdates: UpdatesOf<typeof LauncherShape, 'Recovering'> =
  {
    Recovered: ({ computerId, downloaded, signIn }, { state }) => ({
      model: { computerId, downloaded },
      state:
        signIn === null
          ? { _tag: 'SignedOut', why: state.why }
          : { _tag: 'SignedIn', signIn },
    }),
  };

const lookAgain: UpdatesOf<
  typeof LauncherShape,
  'SignedOut' | 'SignedIn' | 'Outdated'
> = {
  SignInChanged: () => ({
    model: nothingKnown,
    state: { _tag: 'Recovering', why: 'This computer was signed out.' },
  }),
  LookFailed: (_, { model }) => ({
    model: { look: next(model.look, model.pace.again) },
  }),
};

export const signedOutUpdates: UpdatesOf<typeof LauncherShape, 'SignedOut'> =
  lookAgain;

export const signedInUpdates: UpdatesOf<
  typeof LauncherShape,
  'SignedIn' | 'Outdated'
> = {
  ...lookAgain,
  VersionExpected: ({ release, told }, { model, state }) => ({
    model: {
      told,
      checkIn: next(model.checkIn, model.pace.check),
      wanted: release,
      ...(release.sha256 === model.wanted?.sha256
        ? {}
        : { downloadFailed: null, download: first }),
    },
    state: { _tag: 'SignedIn', signIn: state.signIn },
  }),
  LauncherOutdated: ({ why, version, told }, { model, state }) => ({
    model: { told, checkIn: next(model.checkIn, model.pace.check) },
    state: { _tag: 'Outdated', signIn: state.signIn, why, version },
  }),
  StopAsked: ({ why }) => ({
    model: nothingKnown,
    state: { _tag: 'SigningOut', why },
  }),
  CloudNotReached: (_, { model }) => ({
    model: { checkIn: next(model.checkIn, model.pace.again) },
  }),
  CheckAsked: (_, { model }) => ({
    model: { checkIn: next(model.checkIn, 0) },
  }),
  Downloaded: ({ downloaded }) => ({
    model: { downloaded, downloadFailed: null, connect: null },
  }),
  DownloadFailed: ({ why }, { model }) => ({
    model: {
      downloadFailed: why,
      download: next(model.download, model.pace.again),
    },
  }),
  ConnectChanged: ({ status }) => ({ model: { connect: status } }),
};

export const signingOutUpdates: UpdatesOf<typeof LauncherShape, 'SigningOut'> =
  {
    SignedOutHere: (_, { state }) => ({
      state: { _tag: 'SignedOut', why: state.why },
    }),
    SignOutFailed: (_, { model }) => ({
      model: { signOut: next(model.signOut, model.pace.again) },
    }),
  };
