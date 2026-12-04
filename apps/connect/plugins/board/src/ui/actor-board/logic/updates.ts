import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { move, rename } from './commands.ts';
import {
  type BoardShape,
  isStill,
  type Move,
  shownOf,
} from './shared/index.ts';

export const init: InitOf<typeof BoardShape> = () => ({
  model: {
    cards: null,
    failed: null,
    computer: '',
    renaming: {},
    moving: null,
    moves: 0,
    dragging: null,
    drop: null,
  },
});

const movingOf = (
  { id, column, before }: Move,
  data: InstanceOf<typeof BoardShape>,
) =>
  isStill(shownOf(data), { id, column, before })
    ? null
    : { id, column, before, at: data.model.moves + 1 };

export const updates: UpdatesOf<typeof BoardShape> = {
  Watched: ({ cards }) => ({ model: { cards, failed: null } }),
  WatchFailed: ({ why }) => ({ model: { failed: why } }),
  ComputerNamed: ({ name }) => ({ model: { computer: name } }),
  RenameAsked: ({ id, title }, { model }) => ({
    model: { renaming: { ...model.renaming, [id]: title } },
    command: rename({ id, title }),
  }),
  RenameEnded: ({ id }, { model }) => {
    const { [id]: _ended, ...renaming } = model.renaming;
    return { model: { renaming } };
  },
  MoveAsked: (wanted, data) => {
    const moving = movingOf(wanted, data);
    return moving === null
      ? {}
      : { model: { moving, moves: moving.at }, command: move(moving) };
  },
  MoveEnded: ({ at }, { model }) =>
    model.moving?.at === at ? { model: { moving: null } } : {},
  DragStarted: ({ id }) => ({ model: { dragging: id } }),
  DragEnded: () => ({ model: { dragging: null, drop: null } }),
  DraggedOver: ({ column, before }, { model }) =>
    model.drop?.column === column && model.drop.before === before
      ? {}
      : { model: { drop: { column, before } } },
  DragLeft: ({ column }, { model }) =>
    model.drop?.column === column ? { model: { drop: null } } : {},
  Dropped: ({ column, before }, data) => {
    const id = data.model.dragging;
    if (id === null) return {};
    const moving = movingOf({ id, column, before }, data);
    return moving === null
      ? { model: { dragging: null, drop: null } }
      : {
          model: { dragging: null, drop: null, moving, moves: moving.at },
          command: move(moving),
        };
  },
};
