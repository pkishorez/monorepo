import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';

import { remove, restore } from './commands.js';
import type { ProjectListShape } from './shared/index.js';

export const init: InitOf<typeof ProjectListShape> = () => ({
  model: { removed: [], adding: false },
});

export const updates: UpdatesOf<typeof ProjectListShape> = {
  Picked: ({ id }, { props }) => {
    const project = props.projects?.find((each) => each.id === id);
    return project === undefined ? {} : { emit: { _tag: 'Picked', project } };
  },
  Removed: ({ id }, { model, props }) => {
    const project = props.projects?.find((each) => each.id === id);
    if (project === undefined) return {};
    return {
      model: {
        removed: [
          ...model.removed.filter((each) => each.project.id !== id),
          { project, problem: null },
        ],
      },
      command: remove({ id }),
    };
  },
  Forgotten: () => ({ emit: { _tag: 'Changed' } }),
  RemoveRefused: ({ id, problem }, { model }) => ({
    model: {
      removed: model.removed.map((each) =>
        each.project.id === id ? { ...each, problem } : each,
      ),
    },
  }),
  Undone: ({ id }, { model }) => {
    const found = model.removed.find((each) => each.project.id === id);
    return found === undefined
      ? {}
      : {
          command: restore({
            id,
            path: found.project.path,
            addedAt: found.project.addedAt,
          }),
        };
  },
  Restored: () => ({ emit: { _tag: 'Changed' } }),
  Retried: () => ({ emit: { _tag: 'Changed' } }),
  FolderAsked: () => ({ model: { adding: true } }),
  FolderLeft: () => ({ model: { adding: false } }),
  FolderAdded: ({ project }) => ({
    model: { adding: false },
    emit: { _tag: 'Picked', project },
  }),
};
