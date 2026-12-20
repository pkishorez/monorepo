import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import {
  FakeAppShots,
  KnownFakeApps,
  OpenTabs,
} from '../../../replica/index.js';
import { routes } from '../../../routes.js';
import { beginShots, build, endShots, stop } from './effects.js';
import { FakeAppShape } from './shape.js';
import { appOf } from './shared/index.js';
import { Body } from './view/index.js';

export const FakeApp = FakeAppShape.build({
  init: () => ({
    model: { unstopped: null, untaken: null, size: 'mobile', unfolded: [] },
    state: { _tag: 'Running' },
  }),
  on: {
    ShotsAsked: ({ scene, alone }, { props }) => ({
      model: { untaken: null },
      command: beginShots({ id: props.id, scene, alone }),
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
  },
  data: {
    known: KnownFakeApps.read(() => ({})),
    open: OpenTabs.read(() => ({})),
    shots: FakeAppShots.read(({ props }) => ({ id: props.id })),
  },
  states: {
    Running: {
      on: {
        RebuildAsked: (_, self) => {
          const app = appOf(self);
          return app === undefined
            ? {}
            : { state: { _tag: 'Rebuilding', folder: app.folder, line: '' } };
        },
        StopAsked: (_, self) => {
          const app = appOf(self);
          return app === undefined
            ? {}
            : {
                state: { _tag: 'Stopping' },
                model: { unstopped: null },
                command: stop({ folder: app.folder }),
              };
        },
      },
    },
    Rebuilding: {
      on: {
        Progressed: ({ line }, { state }) => ({ state: { ...state, line } }),
        Rebuilt: () => ({ state: { _tag: 'Running' } }),
        Refused: ({ message }, { state }) => ({
          state: { _tag: 'Failed', folder: state.folder, message },
        }),
        RebuildCancelled: () => ({ state: { _tag: 'Running' } }),
        StopAsked: (_, self) => {
          const app = appOf(self);
          return app === undefined
            ? {}
            : {
                state: { _tag: 'Stopping' },
                model: { unstopped: null },
                command: stop({ folder: app.folder }),
              };
        },
      },
      workers: { build: { run: build } },
    },
    Failed: {
      on: {
        RebuildAsked: (_, { state }) => ({
          state: { _tag: 'Rebuilding', folder: state.folder, line: '' },
        }),
        Dismissed: () => ({ state: { _tag: 'Running' } }),
        StopAsked: (_, self) => {
          const app = appOf(self);
          return app === undefined
            ? {}
            : {
                state: { _tag: 'Stopping' },
                model: { unstopped: null },
                command: stop({ folder: app.folder }),
              };
        },
      },
    },
    Stopping: {
      on: {
        Stopped: () => ({ command: Router.push(routes.FakeApps()) }),
        StopRefused: ({ message }) => ({
          state: { _tag: 'Running' },
          model: { unstopped: message },
        }),
      },
    },
  },
});

export const FakeAppView = View.make(FakeApp, (self) => <Body {...self} />);
