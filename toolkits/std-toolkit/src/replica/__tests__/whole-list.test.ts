import { Actor, Runtime } from '@kestack/kabuki';
import { Effect, Schema, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../eschema/entity-eschema/index.js';
import { Replica } from '../index.js';
import { Replicas } from '../engine/index.js';
import { wholeList } from '../shared/strategy/index.js';
import { MemoryStore } from '../store/memory/index.js';
import { eventually, run } from './fixtures.js';

/*
 * wholeList: a Backend that answers with the whole list each time. Each
 * answer yields only what changed: new or different rows, and rows gone
 * from the list as deleted.
 */

const Computer = EntityESchema.make('Computer', 'id', {
  name: Schema.String,
  online: Schema.Boolean,
}).build();
type Computer = typeof Computer.Type;

const computer = (id: string, online = true): Computer => ({
  id,
  name: id,
  online,
});

const pulledOf = (
  answers: ReadonlyArray<ReadonlyArray<Computer>>,
  state: { readonly seen: Readonly<Record<string, string>> } = { seen: {} },
) => {
  const strategy = wholeList({
    schema: Computer,
    read: () => Stream.fromIterable(answers),
  });
  return Stream.runCollect(strategy.run({ key: undefined, state }));
};

const rowsOf = (pulled: { readonly entities: ReadonlyArray<any> }) =>
  pulled.entities.map(({ value, meta }) => ({
    id: value.id,
    online: value.online,
    deleted: meta._d,
  }));

describe('wholeList', () => {
  it('writes changed rows, writes rows gone from the list as deleted, and nothing on an equal list', () =>
    run(
      Effect.gen(function* () {
        const pulled = yield* pulledOf([
          [computer('a'), computer('b')],
          [computer('a'), computer('b')],
          [computer('a', false)],
          [],
        ]);
        expect(pulled.map(rowsOf)).toEqual([
          [
            { id: 'a', online: true, deleted: false },
            { id: 'b', online: true, deleted: false },
          ],
          [],
          [
            { id: 'a', online: false, deleted: false },
            { id: 'b', online: true, deleted: true },
          ],
          [{ id: 'a', online: false, deleted: true }],
        ]);
        expect(pulled.at(-1)?.state).toEqual({ seen: {} });
        const stamps = pulled.flatMap(({ entities }) =>
          entities.map(({ meta }) => meta._u),
        );
        expect(new Set(stamps).size).toBe(stamps.length);
        for (const { entities } of pulled)
          for (const entity of entities)
            expect(
              Schema.decodeUnknownSync(Computer.entity)(entity),
            ).toBeDefined();
      }),
    ));

  it('compares the first answer with the state it resumes from', () =>
    run(
      Effect.gen(function* () {
        const [first] = yield* pulledOf([[computer('a'), computer('b')]]);
        const resumed = yield* pulledOf(
          [[computer('a')], [computer('a')]],
          first!.state,
        );
        expect(resumed.map(rowsOf)).toEqual([
          [{ id: 'b', online: true, deleted: true }],
          [],
        ]);
      }),
    ));

  it('shows the list in a Collection, and a row gone from it leaves', () =>
    run(
      Effect.gen(function* () {
        const backend = yield* SubscriptionRef.make<ReadonlyArray<Computer>>([
          computer('a'),
          computer('b'),
        ]);
        const Listing = Replica.make('listing', {
          collections: {
            computers: {
              schema: Computer,
              sync: wholeList({
                schema: Computer,
                read: () => SubscriptionRef.changes(backend),
              }),
            },
          },
        });
        const Computers = Replica.read('Computers', {
          uses: [Listing],
          args: Schema.Struct({}),
          query: () => (q) => q.from({ c: Listing.at().computers }),
        });
        const Page = Actor.define('Computers', {
          requires: [Listing],
          data: { computers: Computers.result },
        }).build({ data: { computers: Computers.follow(() => ({})) } });
        const runtime = yield* Runtime.scoped(Page, {
          layer: Replicas.layer([Listing], MemoryStore.make()),
        });
        const ids = () => {
          const { value } = (
            runtime.root.data as unknown as {
              readonly computers: { readonly value: any };
            }
          ).computers;
          return value._tag === 'Success'
            ? value.value.map((row: Computer) => row.id).sort()
            : null;
        };
        yield* eventually(() => expect(ids()).toEqual(['a', 'b']));
        yield* SubscriptionRef.set(backend, [computer('b')]);
        yield* eventually(() => expect(ids()).toEqual(['b']));
      }),
    ));
});
