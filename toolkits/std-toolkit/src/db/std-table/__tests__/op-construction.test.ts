import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Ulid } from '../../../core/index.js';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { ESchema } from '../../../eschema/eschema/index.js';
import { StdTable } from '../table/index.js';
import {
  OperationFailure,
  contractLayer,
} from '../shared/table-contract/index.js';
import { makeDeterministicContract } from './deterministic-contract.js';

const table = StdTable.define('op-construction').primary('pk', 'sk').build();
const schema = EntityESchema.make('Task', 'taskId', {
  bucket: Schema.String,
  label: Schema.String,
}).build();
const {
  entities: { tasks: task, settings },
} = StdTable.make(table, {
  tasks: table
    .entity(schema)
    .primary({ pk: ['bucket'] })
    .build(),
  settings: table
    .singleEntity(ESchema.make('Settings', { theme: Schema.String }).build())
    .default({ theme: 'light' }),
});

const key = { taskId: 't1', bucket: 'inbox' };
const value = { ...key, label: 'Write it down' };

/**
 * Building an op must not touch the database. The rule is invisible in a diff,
 * so it is pinned here: every constructor runs against a contract whose reads
 * throw, and every one of them must still produce an op.
 */
describe('transact ops carry intent only', () => {
  const deterministic = makeDeterministicContract(table.logicalName);
  let reads = 0;
  const contract = {
    ...deterministic.contract,
    getItem: () => {
      reads++;
      return Effect.fail(
        new OperationFailure({
          cause: new Error('An op constructor must not read'),
        }),
      );
    },
  };
  const run = <A>(effect: Effect.Effect<A, unknown, unknown>) =>
    Effect.runPromise(
      (effect as Effect.Effect<A, unknown, never>).pipe(
        Effect.provide(contractLayer(table.logicalName, contract)),
        Effect.provideService(Ulid, () => '01ARZ3NDEKTSV4RRFFQ69G5FAV'),
      ) as Effect.Effect<A, never, never>,
    );

  it('builds every keyed op without a read', async () => {
    const ops = await run(
      Effect.all([
        task.tx.insert(value),
        task.tx.update(key, { label: 'changed' }),
        task.tx.update(key, (current) => ({ label: current.label })),
        task.tx.update(
          key,
          { label: 'checked' },
          { check: (current) => current.label !== '' },
        ),
        task.tx.delete(key),
        task.tx.restore(key),
        task.tx.check(key, (current) => current.label !== ''),
        task.tx.exists(key),
        task.tx.notExists(key),
        task.tx.put({
          value,
          meta: {
            _e: 'Task',
            _v: 'v1',
            _u: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
            _d: false,
          },
        }),
        task.tx.unchanged({
          value,
          meta: {
            _e: 'Task',
            _v: 'v1',
            _u: '01ARZ3NDEKTSV4RRFFQ69G5FAV',
            _d: false,
          },
        }),
      ]),
    );
    expect(reads).toBe(0);
    expect(ops).toHaveLength(11);
    expect(ops.map((op) => op.readsCurrent)).toEqual([
      false, // insertOp
      true, // getAndUpdateOp
      true,
      true,
      true, // deleteOp
      true, // restoreOp
      true, // getAndCheckOp
      false, // existsOp
      false, // notExistsOp
      true, // putOp
      false, // unchangedOp
    ]);
  });

  it('builds every single-entity op without a read', async () => {
    const before = reads;
    const ops = await run(
      Effect.all([
        settings.tx.update({ theme: 'dark' }),
        settings.tx.update((current) => ({ theme: current.theme })),
        settings.tx.update(
          { theme: 'checked' },
          { check: (current) => current.theme !== '' },
        ),
        settings.tx.unchanged({
          value: { theme: 'light' },
          meta: { _e: 'Settings', _v: 'v1', _u: '' },
        }),
      ]),
    );
    expect(reads).toBe(before);
    expect(ops.map((op) => op.readsCurrent)).toEqual([true, true, true, false]);
  });
});
