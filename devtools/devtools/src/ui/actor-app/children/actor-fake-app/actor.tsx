import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import { Tab, TabView } from '../actor-tab/index.js';
import { urlOf } from '../actor-tab/shared/index.js';
import {
  ChosenPreferences,
  KnownFakeApps,
  Preferences,
} from '../../../replica/index.js';
import { build, open } from './effects.js';
import { AppWindow, FakeAppShape } from './shape.js';
import { besideName, keptAppOf } from './shared/index.js';
import { Body } from './view/index.js';

export const FakeApp = FakeAppShape.build({
  init: () => ({ state: { _tag: 'Opening' } }),
  data: {
    known: KnownFakeApps.read(() => ({})),
    preferences: ChosenPreferences.read(() => ({})),
  },
  on: {
    WindowChosen: ({ preset, size }) => ({
      command: Preferences.upsert([AppWindow.row({ preset, size })]),
    }),
  },
  states: {
    Opening: {
      on: {
        Opened: ({ folder }) => ({
          state:
            folder === null
              ? { _tag: 'Running' }
              : { _tag: 'Rebuilding', folder, line: '' },
        }),
      },
      workers: { open: { run: open } },
    },
    Running: {
      on: {
        RebuildAsked: (_, self) => {
          const app = keptAppOf(self);
          return app === undefined || !app.where.found
            ? {}
            : { state: { _tag: 'Rebuilding', folder: app.folder, line: '' } };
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
      },
      workers: { build: { run: build } },
    },
    Failed: {
      on: {
        RebuildAsked: (_, { state }) => ({
          state: { _tag: 'Rebuilding', folder: state.folder, line: '' },
        }),
        Dismissed: () => ({ state: { _tag: 'Running' } }),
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
