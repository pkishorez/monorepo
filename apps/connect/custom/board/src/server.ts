import { Effect } from 'effect';
import { Plugin } from '@kestack/connect/plugin';
import { boardTable, openBoard } from './board/index.ts';
import { BoardPlugin } from './plugin.ts';

export default Plugin.server(
  BoardPlugin,
  Effect.gen(function* () {
    yield* Plugin.starting('opening its board');
    const table = yield* Plugin.table(boardTable);
    const board = yield* openBoard.pipe(Effect.provideContext(table));
    return {
      api: {
        Watch: () => board.watch,
        Add: ({ title, column }) => board.add(title, column),
        Move: ({ id, column, before }) => board.move(id, column, before),
        Rename: ({ id, title }) => board.rename(id, title),
        Remove: ({ id }) => board.remove(id),
      },
      tools: {
        list_cards: () =>
          Effect.map(board.list, (all) => ({
            cards: all.map(({ id, title, column, updatedAt }) => ({
              id,
              title,
              column,
              updatedAt,
            })),
          })),
        add_card: ({ title, column }) => board.add(title, column),
        move_card: ({ id, column }) => board.move(id, column, null),
        remove_card: ({ id }) => Effect.as(board.remove(id), { removed: id }),
      },
    };
  }),
);
