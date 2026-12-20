import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { Tab, TabView } from '../actor-tab/index.js';
import { urlOf } from '../actor-tab/shared/index.js';
import { KnownFakeApps } from '../../../replica/index.js';
import { routes } from '../../../routes.js';
import { build, stop } from './effects.js';
import { FakeAppShape } from './shape.js';
import { appOf, besideName } from './shared/index.js';
import { Body } from './view/index.js';

export const FakeApp = FakeAppShape.build({
  init: () => ({
    model: { unstopped: null },
    state: { _tag: 'Running' },
  }),
  data: { known: KnownFakeApps.read(() => ({})) },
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
  children: {
    tab: Actor.child(Tab, {
      props: ({ props }) => ({ name: besideName(props.id) }),
    }),
  },
});

export const FakeAppView = View.make(FakeApp, (self) => (
  <Body
    {...self}
    at={useChild(self.children.tab, urlOf) ?? null}
    panel={<TabView instance={self.children.tab} />}
  />
));
