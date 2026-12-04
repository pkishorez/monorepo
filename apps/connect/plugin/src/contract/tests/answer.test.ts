import { Cause, Data, Effect, Exit, Stream } from 'effect';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { Stopped } from '@kestack/kabuki';
import { Plugin } from '../index.js';

class NotFound extends Data.TaggedError('NotFound')<{}> {}

const stopped = new Stopped({ instance: 'Todos', operation: 'add' });

const dies = (exit: Exit.Exit<unknown, unknown>) =>
  Exit.isFailure(exit) && Cause.hasDies(exit.cause);

describe('Plugin.answer', () => {
  it('keeps an answer and its own failure, and makes a stopped tree a defect', async () => {
    const asked: Effect.Effect<number, NotFound | Stopped> = Effect.succeed(1);
    expectTypeOf(Plugin.answer(asked)).toEqualTypeOf<
      Effect.Effect<number, NotFound>
    >();
    expect(await Effect.runPromise(Plugin.answer(asked))).toBe(1);
    const missing = await Effect.runPromiseExit(
      Plugin.answer(Effect.fail(new NotFound())),
    );
    expect(Exit.isFailure(missing) && Cause.hasFails(missing.cause)).toBe(true);
    const gone = await Effect.runPromiseExit(
      Plugin.answer(Effect.fail(stopped)),
    );
    expect(dies(gone)).toBe(true);
  });

  it('does the same for a stream', async () => {
    const asked: Stream.Stream<number, Stopped> = Stream.concat(
      Stream.make(1, 2),
      Stream.fail(stopped),
    );
    expectTypeOf(Plugin.answer(asked)).toEqualTypeOf<Stream.Stream<number>>();
    const exit = await Effect.runPromiseExit(
      Stream.runCollect(Plugin.answer(asked)),
    );
    expect(dies(exit)).toBe(true);
    expect(
      await Effect.runPromise(
        Stream.runCollect(Plugin.answer(Stream.make(1, 2))),
      ),
    ).toEqual([1, 2]);
  });
});
