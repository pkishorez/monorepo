import { Effect, Fiber, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  Claude as Harness,
  type ClaudeService,
  type CreateInput,
  type Out,
} from '@kestack/ai-toolkit/harness/claude';
import { memoryDisk } from '../../disk/memory/index.ts';
import { ProgramsReal } from '../../programs/real/index.ts';
import { Claude } from '../contract/index.ts';
import { ONE_SHOT, oneShot } from '../real/index.ts';

const success = (result: string) =>
  ({
    type: 'result',
    subtype: 'success',
    is_error: false,
    result,
  }) as never;

const harness = (outs: (input: CreateInput) => Stream.Stream<Out>) => {
  const cancelled: Array<string> = [];
  const asked: Array<CreateInput> = [];
  const service = {
    create: (input: CreateInput) => {
      asked.push(input);
      return outs(input);
    },
    cancel: (id: string) => Effect.sync(() => void cancelled.push(id)),
  } as unknown as ClaudeService;
  return { cancelled, asked, layer: Layer.succeed(Harness, service) };
};

const ask = (layer: Layer.Layer<Harness>, prompt: string) =>
  Effect.flatMap(Claude, (claude) => claude.ask(prompt)).pipe(
    Effect.provide(
      oneShot.pipe(Layer.provide([layer, memoryDisk(), ProgramsReal])),
    ),
  );

describe('Claude, one shot over the harness', () => {
  it('asks once, with no tools and nothing kept, and gives the answer', async () => {
    const fake = harness(() =>
      Stream.make<Array<Out>>(
        { _tag: 'Started', id: 's1' },
        { _tag: 'Ended', status: 'completed', result: success('{"cuts":[]}') },
      ),
    );
    const answer = await Effect.runPromise(ask(fake.layer, 'Cut this'));
    expect(answer).toBe('{"cuts":[]}');
    expect(fake.asked[0]).toMatchObject({ prompt: 'Cut this', cwd: 'claude' });
    expect(ONE_SHOT).toMatchObject({
      tools: [],
      persistSession: false,
      maxTurns: 1,
    });
  });

  it('fails plainly when Claude ends without an answer', async () => {
    const fake = harness(() =>
      Stream.make<Array<Out>>(
        { _tag: 'Started', id: 's1' },
        { _tag: 'Ended', status: 'failed', error: 'not signed in' },
      ),
    );
    const failed = await Effect.runPromise(
      Effect.flip(ask(fake.layer, 'Cut this')),
    );
    expect(failed.message).toBe('Claude did not answer: not signed in');
  });

  it('cancels its session when interrupted', async () => {
    const fake = harness(() =>
      Stream.concat(
        Stream.make<Array<Out>>({ _tag: 'Started', id: 's9' }),
        Stream.never,
      ),
    );
    await Effect.runPromise(
      Effect.gen(function* () {
        const asking = yield* Effect.forkChild(ask(fake.layer, 'Cut this'));
        yield* Effect.sleep('20 millis');
        yield* Fiber.interrupt(asking);
      }),
    );
    expect(fake.cancelled).toEqual(['s9']);
  });
});
