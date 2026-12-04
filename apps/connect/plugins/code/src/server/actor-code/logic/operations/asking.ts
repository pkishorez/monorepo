import { Effect, Stream } from 'effect';
import type { InstanceOf, OperationsOf } from '@kestack/kabuki/types';
import { type Entity, nextUlid } from '@kestack/std-toolkit/core';
import { everyAfter, type Read } from '../../../db/index.ts';
import type { Answer, CodeShape } from '../shared/index.ts';

export type Code = InstanceOf<typeof CodeShape>;

type Answers = OperationsOf<typeof CodeShape>;

export type Asking = Parameters<NonNullable<Answers['harnesses']>>[0];

export type Asked<K extends keyof Answers> = Parameters<
  NonNullable<Answers[K]>
>[1];

type Message = Parameters<Asking['send']>[0];

export const isRead = (held: Code) => held.state._tag !== 'Opening';

export const codeIn = (held: Code) =>
  held.state._tag === 'Failed'
    ? Effect.die(new Error(`The Sessions could not be read: ${held.state.why}`))
    : Effect.succeed(held);

export const opened = (self: Asking) =>
  Effect.flatMap(self.until(isRead), codeIn);

export const told =
  (self: Asking, message: Message) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.tap(effect, () => self.send(message));

export const synced =
  <T>(self: Asking, read: Read<T>, count: (code: Code) => number) =>
  (after: Entity<T> | null) =>
    Stream.unwrap(
      Effect.sync(() => {
        let cursor = after;
        let first = true;
        const next = Effect.suspend(() =>
          Effect.map(everyAfter(read, cursor), (items) => {
            cursor = items.at(-1) ?? cursor;
            return items;
          }),
        );
        return self.changes.pipe(
          Stream.map(count),
          Stream.changes,
          Stream.mapEffect(() => next),
          Stream.filter((items) => {
            const kept = first || items.length > 0;
            first = false;
            return kept;
          }),
        );
      }),
    );

export const following = <A, R>(
  self: Asking,
  count: (code: Code) => number,
  next: Effect.Effect<A, never, R>,
) =>
  self.changes.pipe(
    Stream.map(count),
    Stream.changes,
    Stream.mapEffect(() => next),
  );

export const holding =
  (self: Asking) =>
  (key: string) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.acquireUseRelease(
      Effect.gen(function* () {
        const ask = yield* nextUlid;
        yield* self.send({ _tag: 'Claimed', key, ask });
        yield* self.until(({ model }) => model.claims[key]?.[0] === ask);
        return ask;
      }),
      () => effect,
      (ask) => self.send({ _tag: 'Released', key, ask }),
    );

export const answered = <A extends Answer>(
  self: Asking,
  ask: string,
  test: (answer: Answer) => answer is A,
) =>
  Effect.map(
    self.until(({ model }) => {
      const answer = model.answers[ask];
      return answer !== undefined && test(answer);
    }),
    ({ model }) => model.answers[ask] as A,
  );

export const collected = (self: Asking, ask: string) =>
  self.send({ _tag: 'Collected', ask });
