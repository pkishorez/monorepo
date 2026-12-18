import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { routes } from '../../../../routes.js';
import { beginShots, endShots, stop } from './commands.js';
import { appOf, type FakeAppShape } from './shared/index.js';

type Updates = UpdatesOf<typeof FakeAppShape>;

export const init: InitOf<typeof FakeAppShape> = () => ({
  model: { unstopped: null, untaken: null, size: 'mobile', unfolded: [] },
  state: { _tag: 'Running' },
});

export const updates: Updates = {
  ShotsAsked: ({ story, alone }, { props }) => ({
    model: { untaken: null },
    command: beginShots({ id: props.id, story, alone }),
  }),
  ShotsEndAsked: (_, { props }) => ({ command: endShots({ id: props.id }) }),
  ShotsAnswered: ({ refused }) => ({ model: { untaken: refused } }),
  TabOpened: ({ name }, { props }) => ({
    command: Router.push(routes.FakeApp.Tab({ id: props.id, name })),
  }),
  OpeningFolded: ({ opening, isOpen }, { model }) => {
    const others = model.unfolded.filter((id) => id !== opening);
    return { model: { unfolded: isOpen ? [...others, opening] : others } };
  },
  SizeChosen: ({ size }) => ({ model: { size } }),
  WentBack: (_, { props }) => ({
    command: Router.push(routes.FakeApp({ id: props.id })),
  }),
};

const RebuildAsked: UpdatesOf<
  typeof FakeAppShape,
  'Running'
>['RebuildAsked'] = (_, self) => {
  const app = appOf(self);
  return app === undefined
    ? {}
    : { state: { _tag: 'Rebuilding', folder: app.folder, line: '' } };
};

const StopAsked: Updates['StopAsked'] = (_, self) => {
  const app = appOf(self);
  return app === undefined
    ? {}
    : {
        state: { _tag: 'Stopping' },
        model: { unstopped: null },
        command: stop({ folder: app.folder }),
      };
};

export const running: UpdatesOf<typeof FakeAppShape, 'Running'> = {
  RebuildAsked,
  StopAsked,
};

export const rebuilding: UpdatesOf<typeof FakeAppShape, 'Rebuilding'> = {
  Progressed: ({ line }, { state }) => ({ state: { ...state, line } }),
  Rebuilt: () => ({ state: { _tag: 'Running' } }),
  Refused: ({ message }, { state }) => ({
    state: { _tag: 'Failed', folder: state.folder, message },
  }),
  RebuildCancelled: () => ({ state: { _tag: 'Running' } }),
  StopAsked,
};

export const failed: UpdatesOf<typeof FakeAppShape, 'Failed'> = {
  RebuildAsked: (_, { state }) => ({
    state: { _tag: 'Rebuilding', folder: state.folder, line: '' },
  }),
  Dismissed: () => ({ state: { _tag: 'Running' } }),
  StopAsked,
};

export const stopping: UpdatesOf<typeof FakeAppShape, 'Stopping'> = {
  Stopped: () => ({ command: Router.push(routes.FakeApps()) }),
  StopRefused: ({ message }) => ({
    state: { _tag: 'Running' },
    model: { unstopped: message },
  }),
};
