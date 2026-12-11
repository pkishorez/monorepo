import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Ulid } from '../../../core/index.js';
import { EntityESchema } from '../../../eschema/entity-eschema/index.js';
import { StdTable } from '../table/index.js';
import {
  ConditionFailure,
  contractLayer,
  type StoredItem,
} from '../shared/table-contract/index.js';
import { makeDeterministicContract } from './deterministic-contract.js';

describe('portable optimistic retry', () => {
  it('re-reads and re-runs the callback after a condition conflict', async () => {
    const table = StdTable.define('retry-test').primary('pk', 'sk').build();
    const schema = EntityESchema.make('Counter', 'counterId', {
      count: Schema.Finite,
    }).build();
    const {
      entities: { counters: counter },
    } = StdTable.make(table, {
      counters: table.entity(schema).primary().build(),
    });
    const deterministic = makeDeterministicContract(table.logicalName);
    let conflicts = 0;
    let callbacks = 0;
    const contract = {
      ...deterministic.contract,
      writeItem: (
        request: Parameters<typeof deterministic.contract.writeItem>[0],
      ) =>
        request.condition?.kind === 'updated' && conflicts++ === 0
          ? Effect.fail(new ConditionFailure({}))
          : deterministic.contract.writeItem(request),
    };

    const updated = await Effect.runPromise(
      Effect.gen(function* () {
        yield* counter.insert({ counterId: 'one', count: 0 });
        return yield* counter.getAndUpdate(
          { counterId: 'one' },
          ({ count }) => {
            callbacks++;
            return { count: count + 1 };
          },
        );
      }).pipe(
        Effect.provide(contractLayer(table.logicalName, contract)),
        Effect.provideService(Ulid, () => String(callbacks).padStart(26, '0')),
      ),
    );

    expect(updated.value.count).toBe(1);
    expect(callbacks).toBe(2);
  });
});

describe('put under a concurrent writer', () => {
  const table = StdTable.define('put-race').primary('pk', 'sk').build();
  const schema = EntityESchema.make('Row', 'rowId', {
    label: Schema.String,
  }).build();
  const {
    entities: { rows: row },
  } = StdTable.make(table, {
    rows: table.entity(schema).primary().build(),
  });
  const given = {
    value: { rowId: 'one', label: 'given' },
    meta: { _e: 'Row', _v: 'v1', _u: 'U5', _d: false },
  };

  // Another tab writes `_u` between put's read and its write, once.
  const racing = (otherU: string) => {
    const deterministic = makeDeterministicContract(table.logicalName);
    let raced = false;
    const other = (item: StoredItem) =>
      deterministic.contract.writeItem({
        item: { ...item, meta: { ...item.meta, _u: otherU } },
      });
    const contract = {
      ...deterministic.contract,
      writeItem: (
        request: Parameters<typeof deterministic.contract.writeItem>[0],
      ) =>
        raced
          ? deterministic.contract.writeItem(request)
          : Effect.andThen(
              Effect.andThen(
                other(request.item),
                Effect.sync(() => (raced = true)),
              ),
              deterministic.contract.writeItem(request),
            ),
      transactWriteItems: (
        items: Parameters<typeof deterministic.contract.transactWriteItems>[0],
      ) => {
        const first = items[0];
        return raced || first?.kind !== 'put'
          ? deterministic.contract.transactWriteItems(items)
          : Effect.andThen(
              Effect.andThen(
                other(first.item),
                Effect.sync(() => (raced = true)),
              ),
              deterministic.contract.transactWriteItems(items),
            );
      },
    };
    return { deterministic, layer: contractLayer(table.logicalName, contract) };
  };
  const storedU = (deterministic: { items: ReadonlyMap<string, StoredItem> }) =>
    [...deterministic.items.values()].map(({ meta }) => meta._u);

  it('re-reads and skips when the other writer is newer', async () => {
    const { deterministic, layer } = racing('U9');
    const result = await Effect.runPromise(
      row.put(given).pipe(Effect.provide(layer)),
    );
    expect(result.status).toBe('skipped');
    expect(storedU(deterministic)).toEqual(['U9']);
  });

  it('re-reads and writes over an older other writer', async () => {
    const { deterministic, layer } = racing('U3');
    const result = await Effect.runPromise(
      row.put(given).pipe(Effect.provide(layer)),
    );
    expect(result.status).toBe('written');
    expect(storedU(deterministic)).toEqual(['U5']);
  });

  it('retries a batch the same way', async () => {
    const { deterministic, layer } = racing('U9');
    const results = await Effect.runPromise(
      row.put([given]).pipe(Effect.provide(layer)),
    );
    expect(results.map(({ status }) => status)).toEqual(['skipped']);
    expect(storedU(deterministic)).toEqual(['U9']);
  });
});
