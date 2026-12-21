import type { InstanceOf } from '@kestack/kabuki/types';
import { download, operations, restart, run } from './effects.ts';
import { AppShape, STEADY_AFTER } from './shape.ts';
import { isDownloadWanted, waitAfter } from './shared/index.ts';

type App = InstanceOf<typeof AppShape>;

type Shown = Exclude<App['state'], { readonly _tag: 'Downloading' }>;

const became = (state: Shown) => ({
  state,
  emit: {
    _tag: 'Changed' as const,
    status:
      state._tag === 'Crashed'
        ? { _tag: state._tag, version: state.version, why: state.why }
        : { _tag: state._tag, version: state.version, start: state.start },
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
    Downloaded: ({ version, file }, { model, props }) =>
      version === props.version
        ? {
            model: { starts: model.starts + 1, downloads: 0, reported: null },
            ...became({
              _tag: 'Starting',
              version,
              file,
              start: model.starts + 1,
              port: null,
            }),
          }
        : {},
    DownloadFailed: (_, { model }) => ({
      model: { downloads: model.downloads + 1 },
    }),
  },
  workers: {
    download: {
      each: (app) =>
        isDownloadWanted(app)
          ? [`${app.props.version}#${app.model.downloads}`]
          : [],
      run: download,
    },
    run: {
      each: ({ state }) =>
        state._tag === 'Starting' || state._tag === 'Running'
          ? [`${state.version}#${state.start}`]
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
            ? became({ ...state, _tag: 'Running', port: state.port, since: at })
            : {},
        Reported: ({ start, why }, { state }) =>
          start === state.start ? { model: { reported: why } } : {},
        Ended: ({ start, why }, { model, state }) =>
          start === state.start
            ? {
                model: { crashes: triedAgain(model.pace, model.crashes) },
                ...became({
                  _tag: 'Crashed',
                  version: state.version,
                  file: state.file,
                  why: model.reported ?? why,
                }),
              }
            : {},
      },
    },
    Running: {
      on: {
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
                  version: state.version,
                  file: state.file,
                  why: model.reported ?? why,
                }),
              }
            : {},
      },
    },
    Crashed: {
      on: {
        RestartWaited: (_, { model, state }) => ({
          model: { starts: model.starts + 1, reported: null },
          ...became({
            _tag: 'Starting',
            version: state.version,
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
