import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { KnownFakeApps, OpenTabs } from '../../../replica/index.js';
import { routes } from '../../../routes.js';
import { add, rebuild, remove } from './effects.js';
import { tabsOpenIn } from './shared/index.js';
import { FakeAppsShape } from './shape.js';
import { Body, Start } from './view/index.js';

export const FakeApps = FakeAppsShape.build({
  init: () => ({
    model: { rebuilding: [], unbuilt: null, removing: null },
    state: { _tag: 'Idle' },
  }),
  on: {
    RebuildAsked: ({ id }, { model }) =>
      model.rebuilding.includes(id)
        ? {}
        : {
            model: {
              rebuilding: [...model.rebuilding, id],
              unbuilt: model.unbuilt?.id === id ? null : model.unbuilt,
            },
          },
    Rebuilt: ({ id }, { model }) => ({
      model: { rebuilding: model.rebuilding.filter((one) => one !== id) },
    }),
    RebuildRefused: ({ id, message }, { model }) => ({
      model: {
        rebuilding: model.rebuilding.filter((one) => one !== id),
        unbuilt: { id, message },
      },
    }),
    RemoveAsked: ({ id }, self) =>
      tabsOpenIn(self, id) === null
        ? {
            model: {
              unbuilt:
                self.model.unbuilt?.id === id ? null : self.model.unbuilt,
            },
            command: remove({ id }),
          }
        : { model: { removing: id } },
    RemoveConfirmed: (_, { model }) =>
      model.removing === null
        ? {}
        : {
            model: {
              removing: null,
              unbuilt:
                model.unbuilt?.id === model.removing ? null : model.unbuilt,
            },
            command: remove({ id: model.removing }),
          },
    RemoveCancelled: () => ({ model: { removing: null } }),
    Removed: () => ({}),
  },
  data: {
    known: KnownFakeApps.read(() => ({})),
    open: OpenTabs.read(() => ({})),
  },
  workers: {
    rebuild: { each: ({ model }) => model.rebuilding, run: rebuild },
  },
  states: {
    Idle: {
      on: {
        StartAsked: () => ({ state: { _tag: 'Choosing', refused: null } }),
      },
    },
    Choosing: {
      on: {
        FolderChosen: ({ folder }) =>
          folder.trim() === ''
            ? {}
            : { state: { _tag: 'Adding', folder: folder.trim() } },
        Dismissed: () => ({ state: { _tag: 'Idle' } }),
      },
    },
    Adding: {
      on: {
        Added: ({ id }) => ({
          state: { _tag: 'Idle' },
          command: Router.push(routes.FakeApp({ id })),
        }),
        Refused: ({ message }) => ({
          state: { _tag: 'Choosing', refused: message },
        }),
        Dismissed: () => ({ state: { _tag: 'Idle' } }),
      },
      workers: { add: { run: add } },
    },
  },
});

export const FakeAppsView = View.make(FakeApps, (self) => <Body {...self} />);

export const StartDock = View.make(FakeApps, (self) => <Start {...self} />);
