import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { KnownFakeApps, PullRequests } from '../../../replica/index.js';
import {
  FolderPicker,
  FolderPickerView,
} from './children/actor-folder-picker/index.js';
import { add, remove } from './effects.js';
import { ProjectsShape } from './shape.js';
import { AddProject, Body } from './view/index.js';

export const Projects = ProjectsShape.build({
  init: () => ({
    model: { filter: 'waiting', opened: 0, highlighted: null, hidden: false },
    state: { _tag: 'Idle' },
  }),
  on: {
    RemoveAsked: ({ id }, { model }) => ({
      model: {
        highlighted: model.highlighted === id ? null : model.highlighted,
      },
      command: remove({ id }),
    }),
    Removed: () => ({}),
    HiddenShown: ({ shown }) => ({ model: { hidden: shown } }),
    FilterChosen: ({ filter }) => ({ model: { filter } }),
  },
  data: {
    known: KnownFakeApps.read(() => ({})),
    pullRequests: PullRequests.read(({ model }) => ({
      filter: model.filter,
      project: null,
    })),
  },
  children: {
    picker: Actor.child(FolderPicker, {
      each: ({ model }) => [`${model.opened}`],
      props: ({ state, model }) => ({
        hidden: model.hidden,
        opening: state._tag === 'Adding',
        refused: state._tag === 'Choosing' ? state.refused : null,
      }),
      emits: {
        Opened: ({ folder }) => ({ _tag: 'FolderOpened', folder }),
        HiddenShown: ({ shown }) => ({ _tag: 'HiddenShown', shown }),
      },
    }),
  },
  states: {
    Idle: {
      on: {
        AddAsked: (_, { model }) => ({
          model: { opened: model.opened + 1, highlighted: null },
          state: { _tag: 'Choosing', refused: null },
        }),
      },
    },
    Choosing: {
      on: {
        FolderOpened: ({ folder }) => ({ state: { _tag: 'Adding', folder } }),
        Dismissed: () => ({ state: { _tag: 'Idle' } }),
      },
    },
    Adding: {
      on: {
        Added: ({ id }) => ({
          model: { highlighted: id },
          state: { _tag: 'Idle' },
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

export const ProjectsView = View.make(Projects, (self) => (
  <Body
    {...self}
    picker={self.children.picker.map((one) => (
      <FolderPickerView key={one.key} instance={one} />
    ))}
  />
));

export const AddProjectDock = View.make(Projects, (self) => (
  <AddProject {...self} />
));
