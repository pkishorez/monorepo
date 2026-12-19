import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Attempt, LauncherShape } from './shared/index.ts';

const first: Attempt = { number: 0, after: 0 };

const next = ({ number }: Attempt, after: number): Attempt => ({
  number: number + 1,
  after,
});

const statusMoved = ({ report }: { readonly report: Attempt }) => ({
  report: next(report, 0),
});

const nothingKnown = {
  wanted: null,
  downloaded: null,
  downloadFailed: null,
  connect: null,
  look: first,
  ask: first,
  download: first,
  report: first,
  signOut: first,
};

export const init: InitOf<typeof LauncherShape> = (input) => ({
  model: { ...input, ...nothingKnown },
  state: { _tag: 'Recovering', why: null },
});

export const recoveringUpdates: UpdatesOf<typeof LauncherShape, 'Recovering'> =
  {
    Recovered: ({ downloaded, signIn }, { state }) => ({
      model: { downloaded },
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
  VersionExpected: ({ release }, { model, state }) => ({
    model: {
      ...statusMoved(model),
      ask: next(model.ask, model.pace.check),
      wanted: release,
      ...(release.sha256 === model.wanted?.sha256
        ? {}
        : { downloadFailed: null, download: first }),
    },
    state: { _tag: 'SignedIn', signIn: state.signIn },
  }),
  LauncherOutdated: ({ why, version }, { model, state }) => ({
    model: {
      ...statusMoved(model),
      ask: next(model.ask, model.pace.check),
    },
    state: { _tag: 'Outdated', signIn: state.signIn, why, version },
  }),
  CloudNotReached: (_, { model }) => ({
    model: { ask: next(model.ask, model.pace.again) },
  }),
  CheckAsked: (_, { model }) => ({ model: { ask: next(model.ask, 0) } }),
  Downloaded: ({ downloaded }, { model }) => ({
    model: {
      ...statusMoved(model),
      downloaded,
      downloadFailed: null,
      connect: null,
    },
  }),
  DownloadFailed: ({ why }, { model }) => ({
    model: {
      ...(why === model.downloadFailed ? {} : statusMoved(model)),
      downloadFailed: why,
      download: next(model.download, model.pace.again),
    },
  }),
  ConnectChanged: ({ status }, { model }) => ({
    model: { ...statusMoved(model), connect: status },
  }),
  Reported: (_, { model }) => ({
    model: { report: next(model.report, model.pace.check) },
  }),
  ReportFailed: (_, { model }) => ({
    model: { report: next(model.report, model.pace.again) },
  }),
  ComputerRefused: ({ why }) => ({
    model: nothingKnown,
    state: { _tag: 'SigningOut', why },
  }),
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
