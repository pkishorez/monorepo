import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { KnownFakeApps, OpenTabs } from '../../../replica/index.js';
import { routes } from '../../../routes.js';
import { AddApp, AddAppView } from './children/actor-add-app/index.js';
import { add, rebuild, remove } from './effects.js';
import { soleProjectOf, tabsOpenIn } from './shared/index.js';
import { FakeAppsShape } from './shape.js';
import { Body, Start } from './view/index.js';

export const FakeApps = FakeAppsShape.build({
  init: () => ({
    model: { opened: 0, rebuilding: [], unbuilt: null, removing: null },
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
  children: {
    addApp: Actor.child(AddApp, {
      each: ({ model }) => [`${model.opened}`],
      input: (self) => ({ project: soleProjectOf(self) }),
      props: ({ state }) => ({
        adding: state._tag === 'Adding' ? state.folder : null,
        refused: state._tag === 'Choosing' ? state.refused : null,
      }),
      emits: { Picked: ({ folder }) => ({ _tag: 'AppPicked', folder }) },
    }),
  },
  states: {
    Idle: {
      on: {
        StartAsked: (_, { model }) => ({
          model: { opened: model.opened + 1 },
          state: { _tag: 'Choosing', refused: null },
        }),
      },
    },
    Choosing: {
      on: {
        AppPicked: ({ folder }) => ({ state: { _tag: 'Adding', folder } }),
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

export const FakeAppsView = View.make(FakeApps, (self) => (
  <Body
    {...self}
    addApp={self.children.addApp.map((one) => (
      <AddAppView key={one.key} instance={one} />
    ))}
  />
));

export const StartDock = View.make(FakeApps, (self) => <Start {...self} />);
