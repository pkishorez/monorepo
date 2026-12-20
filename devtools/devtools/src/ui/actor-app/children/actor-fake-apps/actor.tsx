import { View } from '@kestack/kabuki/react';
import { KnownFakeApps, OpenTabs } from '../../../replica/index.js';
import { build, forget, stop } from './effects.js';
import { FakeAppsShape } from './shape.js';
import { Body, Start } from './view/index.js';

export const FakeApps = FakeAppsShape.build({
  init: () => ({
    model: { stopping: [], unstopped: null },
    state: { _tag: 'Idle' },
  }),
  on: {
    ForgetAsked: ({ folder }) => ({ command: forget({ folder }) }),
    Forgotten: () => ({}),
    Stopped: ({ folder }, { model }) => ({
      model: { stopping: model.stopping.filter((one) => one !== folder) },
    }),
    StopRefused: ({ folder, message }, { model }) => ({
      model: {
        stopping: model.stopping.filter((one) => one !== folder),
        unstopped: { folder, message },
      },
    }),
  },
  data: {
    known: KnownFakeApps.read(() => ({})),
    open: OpenTabs.read(() => ({})),
  },
  states: {
    Idle: {
      on: {
        StartAsked: () => ({ state: { _tag: 'Choosing' } }),
        RecentChosen: ({ folder }) => ({
          state: { _tag: 'Building', folder, line: '' },
        }),
        StopAsked: ({ folder }, { model }) =>
          model.stopping.includes(folder)
            ? {}
            : {
                model: {
                  stopping: [...model.stopping, folder],
                  unstopped: null,
                },
                command: stop({ folder }),
              },
      },
    },
    Choosing: {
      on: {
        FolderChosen: ({ folder }) =>
          folder.trim() === ''
            ? {}
            : { state: { _tag: 'Building', folder: folder.trim(), line: '' } },
        Dismissed: () => ({ state: { _tag: 'Idle' } }),
      },
    },
    Building: {
      on: {
        Progressed: ({ line }, { state }) => ({ state: { ...state, line } }),
        Started: () => ({ state: { _tag: 'Idle' } }),
        Refused: ({ message }, { state }) => ({
          state: { _tag: 'Failed', folder: state.folder, message },
        }),
        BuildCancelled: () => ({ state: { _tag: 'Idle' } }),
        StopAsked: ({ folder }, { model }) =>
          model.stopping.includes(folder)
            ? {}
            : {
                model: {
                  stopping: [...model.stopping, folder],
                  unstopped: null,
                },
                command: stop({ folder }),
              },
      },
      workers: { build: { run: build } },
    },
    Failed: {
      on: {
        RetryAsked: (_, { state }) => ({
          state: { _tag: 'Building', folder: state.folder, line: '' },
        }),
        Dismissed: () => ({ state: { _tag: 'Idle' } }),
        StartAsked: () => ({ state: { _tag: 'Choosing' } }),
        RecentChosen: ({ folder }) => ({
          state: { _tag: 'Building', folder, line: '' },
        }),
        StopAsked: ({ folder }, { model }) =>
          model.stopping.includes(folder)
            ? {}
            : {
                model: {
                  stopping: [...model.stopping, folder],
                  unstopped: null,
                },
                command: stop({ folder }),
              },
      },
    },
  },
});

export const FakeAppsView = View.make(FakeApps, (self) => <Body {...self} />);

export const StartDock = View.make(FakeApps, (self) => <Start {...self} />);
