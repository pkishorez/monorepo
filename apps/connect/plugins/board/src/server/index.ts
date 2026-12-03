import { Context, Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { BoardPlugin } from '../plugin.ts';
import { boardTable } from './db/index.ts';
import { Board } from './services/board/contract/index.ts';
import { BoardReal } from './services/board/real/index.ts';

export default Plugin.server(
  BoardPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its board');
    const table = yield* Plugin.table(boardTable);
    const services = yield* Layer.build(
      BoardReal.pipe(Layer.provide(Layer.succeedContext(table))),
    );
    const board = Context.get(services, Board);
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
