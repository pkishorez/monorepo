import { Router } from '@kestack/kabuki/routing';
import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { homeRoute } from '../../../logic/shared/index.ts';
import { confirmRemove } from './commands.ts';
import { type HabitScreenShape, renamedOf } from './shared/index.ts';

export const init: InitOf<typeof HabitScreenShape> = ({ id }) => ({
  model: { id, editing: null },
});

export const updates: UpdatesOf<typeof HabitScreenShape> = {
  BackAsked: () => ({ command: Router.push(homeRoute) }),
  RenameOpened: (_, { props }) =>
    props.habit === null ? {} : { model: { editing: props.habit.name } },
  NameTyped: ({ name }) => ({ model: { editing: name } }),
  RenameCancelled: () => ({ model: { editing: null } }),
  RenameAsked: (_, data) => {
    if (data.model.editing === null) return {};
    const name = renamedOf(data);
    return name === null
      ? { model: { editing: null } }
      : {
          model: { editing: null },
          emit: { _tag: 'Renamed', id: data.model.id, name },
        };
  },
  RemoveAsked: (_, { props }) =>
    props.habit === null
      ? {}
      : { command: confirmRemove({ name: props.habit.name }) },
  RemoveAnswered: ({ name, sure }, { model }) =>
    sure ? { emit: { _tag: 'RemoveConfirmed', id: model.id, name } } : {},
};
