import { Effect } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Connect } from './children/actor-connect/index.ts';
import {
  checkIn,
  download,
  keep,
  look,
  recover,
  save,
  saveTools,
  signOut,
  tellProblem,
} from './effects.ts';
import { LauncherShape } from './shape.ts';
import type { Attempt } from './shape.ts';
import { launcherProblem, launcherStatus } from './shared/index.ts';

const first: Attempt = { number: 0, after: 0 };

const next = ({ number }: Attempt, after: number): Attempt => ({
  number: number + 1,
  after,
});

const nothingKnown = {
  asked: 'Run',
  wanted: null,
  downloaded: null,
  downloadFailed: null,
  outdated: null,
  connect: null,
  tools: null,
  told: null,
  look: first,
  checkIn: first,
  download: first,
  signOut: first,
} as const;

export const Launcher = LauncherShape.build({
  init: (input) => ({
    model: { ...input, computerId: null, ...nothingKnown },
    state: { _tag: 'Recovering', why: null },
  }),
  on: {
    ToolsOffered: ({ tools }) => ({ model: { tools } }),
  },
  workers: {
    save: {
      each: (launcher) => [JSON.stringify(launcherStatus(launcher))],
      run: save,
    },
    saveTools: {
      each: ({ model }) => [JSON.stringify(model.tools)],
      run: saveTools,
    },
    look: {
      each: ({ model, state }) =>
        state._tag === 'Recovering' || state._tag === 'SigningOut'
          ? []
          : [`${model.look.number}`],
      run: look,
    },
  },
  operations: {
    checkWithCloud: (self) => Effect.asVoid(self.send({ _tag: 'CheckAsked' })),
    offerTools: (self, tools) =>
      Effect.asVoid(self.send({ _tag: 'ToolsOffered', tools })),
  },
  states: {
    Recovering: {
      on: {
        Recovered: ({ computerId, asked, downloaded, signIn }, { state }) => ({
          model: { computerId, asked, downloaded },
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
        RunAsked: ({ release, told }, { model }) => ({
          model: {
            asked: 'Run',
            told,
            checkIn: next(model.checkIn, model.pace.check),
            wanted: release,
            outdated: null,
            ...(release.sha256 === model.wanted?.sha256
              ? {}
              : { downloadFailed: null, download: first }),
          },
        }),
        StopAsked: ({ told }, { model }) => ({
          model: {
            asked: 'Stop',
            told,
            connect: null,
            checkIn: next(model.checkIn, model.pace.again),
          },
        }),
        LauncherOutdated: ({ why, told }, { model }) => ({
          model: {
            asked: 'Run',
            told,
            outdated: why,
            checkIn: next(model.checkIn, model.pace.check),
          },
        }),
        SignOutAsked: ({ why }) => ({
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
      workers: {
        keep: {
          each: ({ model }) => [
            `${model.asked}:${model.downloaded?.sha256 ?? 'nothing'}`,
          ],
          run: keep,
        },
        checkIn: {
          each: ({ model }) => [`${model.checkIn.number}`],
          run: checkIn,
        },
        tellProblem: {
          each: (launcher) => {
            const problem = launcherProblem(launcher);
            return problem === launcher.model.told ? [] : [`${problem}`];
          },
          run: tellProblem,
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
      children: {
        connect: Actor.child(Connect, {
          each: ({ model }) =>
            model.asked === 'Stop' || model.downloaded === null
              ? []
              : [model.downloaded],
          key: ({ sha256 }) => sha256,
          input: ({ model, row }) => ({
            launcher: model.launcher,
            key: model.key,
            restartAfter: model.pace.restart,
            file: row.file,
          }),
          emits: {
            Changed: ({ status }) => ({ _tag: 'ConnectChanged', status }),
          },
        }),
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
