import { Effect } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Connect } from './children/actor-connect/index.ts';
import { checkIn, download, look, recover, save, signOut } from './effects.ts';
import { LauncherShape } from './shape.ts';
import type { Attempt } from './shape.ts';
import {
  launcherProblem,
  activeSignIn,
  launcherStatus,
} from './shared/index.ts';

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

export const Launcher = LauncherShape.build({
  init: (input) => ({
    model: { ...input, computerId: null, ...nothingKnown },
    state: { _tag: 'Recovering', why: null },
  }),
  workers: {
    save: {
      each: (launcher) => [JSON.stringify(launcherStatus(launcher))],
      run: save,
    },
    look: {
      each: ({ model, state }) =>
        state._tag === 'Recovering' || state._tag === 'SigningOut'
          ? []
          : [`${model.look.number}`],
      run: look,
    },
    checkIn: {
      each: (launcher) =>
        activeSignIn(launcher) === null
          ? []
          : [`${launcher.model.checkIn.number}:${launcherProblem(launcher)}`],
      run: checkIn,
    },
    download: {
      each: ({ model }) =>
        model.wanted === null ||
        model.wanted.sha256 === model.downloaded?.sha256
          ? []
          : [`${model.wanted.sha256}#${model.download.number}`],
      run: download,
    },
  },
  operations: {
    checkWithCloud: (self) => Effect.asVoid(self.send({ _tag: 'CheckAsked' })),
  },
  children: {
    connect: Actor.child(Connect, {
      each: (launcher) =>
        activeSignIn(launcher) === null || launcher.model.downloaded === null
          ? []
          : [launcher.model.downloaded],
      key: ({ sha256 }) => sha256,
      input: ({ model, row }) => ({
        launcher: model.launcher,
        key: model.key,
        restartAfter: model.pace.restart,
        version: row.version,
        file: row.file,
      }),
      emits: {
        Changed: ({ status }) => ({ _tag: 'ConnectChanged', status }),
      },
    }),
  },
  states: {
    Recovering: {
      on: {
        Recovered: ({ computerId, downloaded, signIn }, { state }) => ({
          model: { computerId, downloaded },
          state:
            signIn === null
              ? { _tag: 'SignedOut', why: state.why }
              : { _tag: 'SignedIn', signIn },
        }),
      },
      workers: { recover: { run: recover } },
    },
    SignedOut: {
      on: {
        SignInChanged: () => ({
          model: nothingKnown,
          state: { _tag: 'Recovering', why: 'This computer was signed out.' },
        }),
        LookFailed: (_, { model }) => ({
          model: { look: next(model.look, model.pace.again) },
        }),
      },
    },
    SignedIn: {
      on: {
        SignInChanged: () => ({
          model: nothingKnown,
          state: { _tag: 'Recovering', why: 'This computer was signed out.' },
        }),
        LookFailed: (_, { model }) => ({
          model: { look: next(model.look, model.pace.again) },
        }),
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
      },
    },
    Outdated: {
      on: {
        SignInChanged: () => ({
          model: nothingKnown,
          state: { _tag: 'Recovering', why: 'This computer was signed out.' },
        }),
        LookFailed: (_, { model }) => ({
          model: { look: next(model.look, model.pace.again) },
        }),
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
      },
    },
    SigningOut: {
      on: {
        SignedOutHere: (_, { state }) => ({
          state: { _tag: 'SignedOut', why: state.why },
        }),
        SignOutFailed: (_, { model }) => ({
          model: { signOut: next(model.signOut, model.pace.again) },
        }),
      },
      workers: {
        signOut: {
          each: ({ model }) => [`${model.signOut.number}`],
          run: signOut,
        },
      },
    },
  },
});
