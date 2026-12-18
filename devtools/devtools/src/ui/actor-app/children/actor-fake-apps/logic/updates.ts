import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { stop } from './commands.js';
import type { FakeAppsShape } from './shared/index.js';

const without = (all: ReadonlyArray<string>, folder: string) =>
  all.filter((one) => one !== folder);

export const init: InitOf<typeof FakeAppsShape> = () => ({
  model: { stopping: [], problem: null },
  state: { _tag: 'Idle' },
});

export const updates: UpdatesOf<typeof FakeAppsShape> = {
  StartAsked: (_, { state }) =>
    state._tag === 'Building' ? {} : { state: { _tag: 'Choosing' } },
  FolderChosen: ({ folder }, { state }) =>
    state._tag === 'Building' || folder.trim() === ''
      ? {}
      : { state: { _tag: 'Building', folder: folder.trim(), line: '' } },
  Dismissed: () => ({ state: { _tag: 'Idle' } }),
  Progressed: ({ line }, { state }) =>
    state._tag === 'Building' ? { state: { ...state, line } } : {},
  Started: () => ({ state: { _tag: 'Idle' } }),
  Refused: ({ message }, { state }) =>
    state._tag === 'Building'
      ? { state: { _tag: 'Failed', folder: state.folder, message } }
      : {},
  StopAsked: ({ folder }, { model }) =>
    model.stopping.includes(folder)
      ? {}
      : {
          model: { stopping: [...model.stopping, folder], problem: null },
          command: stop({ folder }),
        },
  Stopped: ({ folder }, { model }) => ({
    model: { stopping: without(model.stopping, folder) },
  }),
  StopRefused: ({ folder, message }, { model }) => ({
    model: { stopping: without(model.stopping, folder), problem: message },
  }),
};
