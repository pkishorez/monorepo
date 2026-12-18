import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { add, listBranches, remove } from './commands.js';
import type { WorktreeShape } from './shared/index.js';

const viewing = { _tag: 'Viewing', refusal: null } as const;

export const init: InitOf<typeof WorktreeShape> = ({ path }) => ({
  model: { path, round: 0, worktrees: null, branches: null },
  state: viewing,
});

export const updates: UpdatesOf<typeof WorktreeShape> = {
  Followed: ({ path }, { model }) =>
    path === model.path ? {} : { model: { ...model, path }, state: viewing },
  Listed: ({ worktrees }, { model, state }) => ({
    model: { ...model, worktrees },
    ...(state._tag === 'Unreadable' ? { state: viewing } : {}),
  }),
  Unread: ({ message }) => ({ state: { _tag: 'Unreadable', message } }),
  Switched: ({ path }, { model }) =>
    path === model.path ? {} : { emit: { _tag: 'Picked', path } },
  BranchesAsked: (_, { model }) => ({
    model: { ...model, branches: null },
    command: listBranches({ path: model.path }),
  }),
  BranchesListed: ({ branches }, { model }) => ({
    model: { ...model, branches },
  }),
  AddAsked: ({ branch }, { model, state }) =>
    state._tag !== 'Viewing'
      ? {}
      : {
          state: { _tag: 'Adding', branch },
          command: add({ path: model.path, branch }),
        },
  Added: ({ path }, { model }) => ({
    model: { ...model, round: model.round + 1 },
    state: viewing,
    emit: { _tag: 'Picked', path },
  }),
  RemoveAsked: (_, { model, state }) => {
    const main = model.worktrees?.find((one) => one.main);
    return state._tag !== 'Viewing' || main === undefined
      ? {}
      : {
          state: { _tag: 'Removing', path: model.path },
          command: remove({ path: model.path, main: main.path }),
        };
  },
  Removed: ({ main }, { model }) => ({
    model: { ...model, round: model.round + 1 },
    state: viewing,
    emit: { _tag: 'Picked', path: main },
  }),
  Refused: ({ message }) => ({
    state: { _tag: 'Viewing', refusal: message },
  }),
};
