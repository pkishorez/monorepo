import { Console, Effect, Stream } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { board, saveAndList } from '../components/board.ts';

export const program = Effect.suspend(() => {
  // The adapter: Memory binds the 'board' table to a home, with a layer.
  const memory = Memory.bind(board);

  return Effect.gen(function* () {
    // The program runs on whatever home it is given.
    const tasks = yield* saveAndList;
    yield* Console.log('what the program read', tasks);

    // Underneath, the rows as the adapter keeps them: keys, data, meta.
    const rows = yield* Stream.runCollect(StdTable.scan(board));
    yield* Console.log('what the adapter stored', [...rows]);
  }).pipe(Effect.provide(memory.layer));
});
