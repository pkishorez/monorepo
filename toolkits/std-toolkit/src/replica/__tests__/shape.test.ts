import { Actor, Runtime } from '@kestack/kabuki';
import { Effect, Schema } from 'effect';
import { expect, it } from 'vitest';
import type { Entity } from '../../core/index.js';
import { EntityESchema } from '../../eschema/entity-eschema/index.js';
import { oldToNew } from '../shared/strategy/index.js';
import { Replica } from '../index.js';
import { Replicas } from '../engine/index.js';
import { MemoryStore } from '../store/memory/index.js';
import { eventually, run } from './fixtures.js';

/*
 * The shape a row has: what the Backend saved under an older version shows
 * at the latest one, and a rich value such as a Date shows as itself while
 * the Store keeps its encoded form.
 */

const Task = EntityESchema.make('Task', 'id', {
  title: Schema.String,
  open: Schema.Boolean,
  dueAt: Schema.DateFromString,
})
  .evolve(
    'v2',
    { open: null, status: Schema.Literals(['open', 'done']) },
    ({ open, ...v1 }) => ({
      ...v1,
      status: open ? ('open' as const) : ('done' as const),
    }),
  )
  .build();

const due = '2026-05-01T09:00:00.000Z';
const saved: Entity<unknown> = {
  value: { id: 't1', title: 'Write the plan', open: true, dueAt: due },
  meta: { _e: 'Task', _v: 'v1', _u: '0000000001', _d: false },
};

const makeTab = (entities: ReadonlyArray<Entity<unknown>>) => {
  const Board = Replica.make('board', {
    gcTime: 50,
    collections: {
      tasks: {
        schema: Task,
        sync: oldToNew({
          fetch: ({ after }) => Effect.succeed(after === null ? entities : []),
        }),
      },
    },
  });
  const Tasks = Replica.read('Tasks', {
    uses: [Board],
    args: Schema.Struct({}),
    query: () => (q) => q.from({ t: Board.at().tasks }),
  });
  const Page = Actor.define('Page', {
    requires: [Board],
    model: {},
    data: { tasks: Tasks.result },
  });
  const PageLive = Page.build({
    init: () => ({ model: {} }),
    data: { tasks: Tasks.follow(() => ({})) },
  });
  return { Board, PageLive };
};

it('shows a row saved under an older version in the latest shape, with its Date, and again from the Store alone', () =>
  run(
    Effect.gen(function* () {
      const store = MemoryStore.make();
      const open = (entities: ReadonlyArray<Entity<unknown>>) =>
        Effect.gen(function* () {
          const { Board, PageLive } = makeTab(entities);
          yield* Runtime.scoped(PageLive, {
            layer: Replicas.layer([Board], store),
          });
          yield* eventually(() =>
            expect(Board.at().tasks.get('t1')).toMatchObject({
              title: 'Write the plan',
              status: 'open',
              dueAt: new Date(due),
            }),
          );
          expect(Board.at().tasks.get('t1')).not.toHaveProperty('open');
        });
      yield* Effect.scoped(open([saved]));
      yield* open([]);
    }),
  ));
