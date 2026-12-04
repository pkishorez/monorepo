import { Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { Runtime } from '@kestack/kabuki';
import { BoardPlugin } from '../contract/index.ts';
import { Board } from './actor-board/index.ts';
import { boardTable } from './db/index.ts';

export default Plugin.server(
  BoardPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its board');
    const table = yield* Plugin.table(boardTable);
    const runtime = yield* Runtime.scoped(Board, {
      layer: Layer.succeedContext(table),
    });
    const board = runtime.root.operations;
    return {
      api: {
        Watch: () => Plugin.answer(board.watch()),
        Add: (card) => Plugin.answer(board.add(card)),
        Move: (where) => Plugin.answer(board.move(where)),
        Rename: (card) => Plugin.answer(board.rename(card)),
        Remove: (card) => Plugin.answer(board.remove(card)),
      },
      tools: {
        list_cards: () => Plugin.answer(board.list()),
        add_card: (card) => Plugin.answer(board.add(card)),
        move_card: ({ id, column }) =>
          Plugin.answer(board.move({ id, column, before: null })),
        remove_card: ({ id }) =>
          Plugin.answer(Effect.as(board.remove({ id }), { removed: id })),
      },
    };
  }),
);
