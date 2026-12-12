import { expect, it } from '@effect/vitest';
import { Context, Duration, Effect, Tracer } from 'effect';
import type { Scope } from 'effect';

class Spans extends Context.Service<
  Spans,
  () => readonly Tracer.NativeSpan[]
>()('std-toolkit/test/Spans') {}

type Step<A> = Effect.Effect<A, unknown, Spans | Scope.Scope>;

export function promise<S, O>(definition: {
  readonly title: string;
  readonly description?: string;
  readonly prepare: Step<S>;
  readonly act: (state: S) => Step<O>;
  readonly verify: (output: O, state: S) => Step<void>;
}): void {
  it.live(definition.title, () => {
    const spans: Tracer.NativeSpan[] = [];
    const tracer = Tracer.make({
      span(options) {
        const span = new Tracer.NativeSpan(options);
        spans.push(span);
        return span;
      },
    });
    return Effect.gen(function* () {
      const state = yield* definition.prepare;
      const output = yield* definition.act(state);
      yield* definition.verify(output, state);
    }).pipe(
      Effect.scoped,
      Effect.provideService(Spans, () => spans),
      Effect.withTracer(tracer),
    );
  });
}

export function check(
  description: string,
  passed: boolean,
): Effect.Effect<void> {
  return Effect.sync(() => {
    expect(passed, description).toBe(true);
  });
}

export function budget(
  span: string,
  max: Duration.Input,
): Effect.Effect<void, never, Spans> {
  return Effect.flatMap(Spans, (recorded) => {
    const limit = Duration.toMillis(max);
    const durations = recorded()
      .filter(({ name }) => name === span)
      .map(({ status }) =>
        status._tag === 'Ended'
          ? Number(status.endTime - status.startTime) / 1_000_000
          : Infinity,
      );
    return check(
      `every "${span}" span ended within ${limit}ms (slowest ${Math.max(...durations)}ms)`,
      durations.length > 0 && Math.max(...durations) <= limit,
    );
  });
}
