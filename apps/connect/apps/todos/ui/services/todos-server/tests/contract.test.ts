import { Effect } from 'effect';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { TodosServer, TodosServerUnreachable } from '../contract/index.ts';
import { todosServer } from '../fake/index.ts';

type Control = 'StopAnswering' | 'AnswerAgain';

interface Subject {
  readonly layer: Layer.Layer<TodosServer>;
  readonly control: (control: Control) => Effect.Effect<unknown, string>;
}

const keepsTheContract = ({ layer, control }: Subject) => {
  const run = <A, E>(checks: Effect.Effect<A, E, TodosServer>) =>
    Effect.runPromise(Effect.provide(checks, layer));

  it('says it is the Todos server', () =>
    run(
      Effect.gen(function* () {
        const { name } = yield* (yield* TodosServer).about;
        expect(name).toBe('Todos server');
      }),
    ));

  it('fails with TodosServerUnreachable while it does not answer', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* TodosServer;
        yield* control('StopAnswering');
        expect(yield* Effect.flip(about)).toBeInstanceOf(
          TodosServerUnreachable,
        );
      }),
    ));

  it('answers again once it answers again', () =>
    run(
      Effect.gen(function* () {
        const { about } = yield* TodosServer;
        yield* control('StopAnswering');
        yield* control('AnswerAgain');
        expect((yield* about).name).toBe('Todos server');
      }),
    ));
};

describe('fake', () => {
  const world = FakeWorld.make([todosServer]);
  keepsTheContract({
    layer: world.layer,
    control: (control) => world.control('todosServer', control, {}),
  });
});
