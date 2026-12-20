import { View } from '@kestack/kabuki/react';
import {
  KnownFakeApps,
  Packages,
  Worktrees,
} from '../../../../../replica/index.js';
import { AddAppShape } from './shape.js';
import { Body } from './view/index.js';

export const AddApp = AddAppShape.build({
  init: ({ project }) => ({
    model: { only: project !== null, filter: '', active: null },
    state:
      project === null ? { _tag: 'Projects' } : { _tag: 'Worktrees', project },
  }),
  on: {
    FilterChanged: ({ filter }) => ({ model: { filter, active: null } }),
    EntryPointed: ({ key }) => ({ model: { active: key } }),
  },
  data: {
    known: KnownFakeApps.read(() => ({})),
    worktrees: Worktrees.read(({ state }) => ({
      folder: state._tag === 'Worktrees' ? state.project.folder : null,
    })),
    packages: Packages.read(({ state }) => ({
      folder: state._tag === 'Packages' ? state.worktree.folder : null,
    })),
  },
  states: {
    Projects: {
      on: {
        ProjectChosen: ({ project }) =>
          project.found
            ? {
                model: { filter: '', active: null },
                state: { _tag: 'Worktrees', project },
              }
            : {},
      },
    },
    Worktrees: {
      on: {
        WorktreeChosen: ({ worktree }, { state }) => ({
          model: { filter: '', active: null },
          state: { _tag: 'Packages', project: state.project, worktree },
        }),
        WentBack: ({ to }, { model }) =>
          to === 'Projects' && !model.only
            ? {
                model: { filter: '', active: null },
                state: { _tag: 'Projects' },
              }
            : {},
      },
    },
    Packages: {
      on: {
        PackageChosen: ({ folder }, { props }) =>
          props.adding === null ? { emit: { _tag: 'Picked', folder } } : {},
        WentBack: ({ to }, { model, state }) =>
          to === 'Worktrees'
            ? {
                model: { filter: '', active: null },
                state: { _tag: 'Worktrees', project: state.project },
              }
            : model.only
              ? {}
              : {
                  model: { filter: '', active: null },
                  state: { _tag: 'Projects' },
                },
      },
    },
  },
});

export const AddAppView = View.make(AddApp, (self) => <Body {...self} />);
