import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { forget, stop } from './commands.js';
import type { FakeAppsShape } from './shared/index.js';

type Updates = UpdatesOf<typeof FakeAppsShape>;

const without = (all: ReadonlyArray<string>, folder: string) =>
  all.filter((one) => one !== folder);

export const init: InitOf<typeof FakeAppsShape> = () => ({
  model: { stopping: [], unstopped: null },
  state: { _tag: 'Idle' },
});

export const updates: Updates = {
  ForgetAsked: ({ folder }) => ({ command: forget({ folder }) }),
  Forgotten: () => ({}),
  Stopped: ({ folder }, { model }) => ({
    model: { stopping: without(model.stopping, folder) },
  }),
  StopRefused: ({ folder, message }, { model }) => ({
    model: {
      stopping: without(model.stopping, folder),
      unstopped: { folder, message },
    },
  }),
};

const StartAsked: Updates['StartAsked'] = () => ({
  state: { _tag: 'Choosing' },
});

const RecentChosen: Updates['RecentChosen'] = ({ folder }) => ({
  state: { _tag: 'Building', folder, line: '' },
});

const StopAsked: Updates['StopAsked'] = ({ folder }, { model }) =>
  model.stopping.includes(folder)
    ? {}
    : {
        model: { stopping: [...model.stopping, folder], unstopped: null },
        command: stop({ folder }),
      };

export const idle: UpdatesOf<typeof FakeAppsShape, 'Idle'> = {
  StartAsked,
  RecentChosen,
  StopAsked,
};

export const choosing: UpdatesOf<typeof FakeAppsShape, 'Choosing'> = {
  FolderChosen: ({ folder }) =>
    folder.trim() === ''
      ? {}
      : { state: { _tag: 'Building', folder: folder.trim(), line: '' } },
  Dismissed: () => ({ state: { _tag: 'Idle' } }),
};

export const building: UpdatesOf<typeof FakeAppsShape, 'Building'> = {
  Progressed: ({ line }, { state }) => ({ state: { ...state, line } }),
  Started: () => ({ state: { _tag: 'Idle' } }),
  Refused: ({ message }, { state }) => ({
    state: { _tag: 'Failed', folder: state.folder, message },
  }),
  BuildCancelled: () => ({ state: { _tag: 'Idle' } }),
  StopAsked,
};

export const failed: UpdatesOf<typeof FakeAppsShape, 'Failed'> = {
  RetryAsked: (_, { state }) => ({
    state: { _tag: 'Building', folder: state.folder, line: '' },
  }),
  Dismissed: () => ({ state: { _tag: 'Idle' } }),
  StartAsked,
  RecentChosen,
  StopAsked,
};
