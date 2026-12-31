import type { InstanceOf } from '@kestack/kabuki/types';
import { download, listTools, operations, restart, run } from './effects.ts';
import { AppShape, STEADY_AFTER } from './shape.ts';
import type { AppStatus } from './shape.ts';
import { isDownloadWanted, waitAfter } from './shared/index.ts';

type App = InstanceOf<typeof AppShape>;

type Shown = Exclude<App['state'], { readonly _tag: 'Downloading' }>;

const statusSeen = (state: Shown): AppStatus => {
  const { sha256 } = state;
  switch (state._tag) {
    case 'Starting':
      return { _tag: 'Starting', sha256, start: state.start };
    case 'Running':
      return {
        _tag: 'Running',
        sha256,
        start: state.start,
        tools: state.tools,
      };
    case 'Crashed':
      return { _tag: 'Crashed', sha256, why: state.why };
  }
};

const became = (state: Shown) => ({
  state,
  emit: {
    _tag: 'Changed' as const,
    status: statusSeen(state),
  },
});

const triedAgain = (pace: App['model']['pace'], tries: number) =>
  waitAfter(pace, tries) === pace.longest ? tries : tries + 1;

export const App = AppShape.build({
  init: (input) => ({
    model: {
      ...input,
      starts: input.startsBefore,
      downloads: 0,
      crashes: 0,
      reported: null,
    },
    state: { _tag: 'Downloading' },
  }),
  operations,
  on: {
    Downloaded: ({ sha256, file }, { model, props }) =>
      sha256 === props.server.sha256
        ? {
            model: { starts: model.starts + 1, downloads: 0, reported: null },
            ...became({
              _tag: 'Starting',
              sha256,
              file,
              start: model.starts + 1,
              port: null,
            }),
          }
        : {},
    DownloadFailed: ({ sha256, why }, { model }) => ({
      model: { downloads: model.downloads + 1 },
      emit: { _tag: 'NotDownloaded', sha256, why },
    }),
  },
  workers: {
    download: {
      each: (app) =>
        isDownloadWanted(app)
          ? [`${app.props.server.sha256}#${app.model.downloads}`]
          : [],
      run: download,
    },
    run: {
      each: ({ state }) =>
        state._tag === 'Starting' || state._tag === 'Running'
          ? [`${state.sha256}#${state.start}`]
          : [],
      run,
    },
  },
  states: {
    Downloading: {},
    Starting: {
      on: {
        Launched: ({ start, port }, { state }) =>
          start === state.start && state.port === null
            ? { state: { ...state, port } }
            : {},
        Subscribed: ({ start }, { state, at }) =>
          start === state.start && state.port !== null
            ? became({
                ...state,
                _tag: 'Running',
                port: state.port,
                since: at,
                tools: null,
              })
            : {},
        Reported: ({ start, why }, { state }) =>
          start === state.start ? { model: { reported: why } } : {},
        Ended: ({ start, why }, { model, state }) =>
          start === state.start
            ? {
                model: { crashes: triedAgain(model.pace, model.crashes) },
                ...became({
                  _tag: 'Crashed',
                  sha256: state.sha256,
                  file: state.file,
                  why: model.reported ?? why,
                }),
              }
            : {},
      },
    },
    Running: {
      on: {
        ToolsListed: ({ start, tools }, { state }) =>
          start === state.start ? became({ ...state, tools }) : {},
        Reported: ({ start, why }, { state }) =>
          start === state.start ? { model: { reported: why } } : {},
        Ended: ({ start, why }, { model, state, at }) =>
          start === state.start
            ? {
                model: {
                  crashes:
                    at - state.since > STEADY_AFTER
                      ? 1
                      : triedAgain(model.pace, model.crashes),
                },
                ...became({
                  _tag: 'Crashed',
                  sha256: state.sha256,
                  file: state.file,
                  why: model.reported ?? why,
                }),
              }
            : {},
      },
      workers: {
        tools: { each: ({ state }) => [`${state.start}`], run: listTools },
      },
    },
    Crashed: {
      on: {
        RestartWaited: (_, { model, state }) => ({
          model: { starts: model.starts + 1, reported: null },
          ...became({
            _tag: 'Starting',
            sha256: state.sha256,
            file: state.file,
            start: model.starts + 1,
            port: null,
          }),
        }),
      },
      workers: { restart: { run: restart } },
    },
  },
});
