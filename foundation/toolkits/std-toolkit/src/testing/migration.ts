import { Effect } from 'effect';
import { expect } from 'vitest';
import { makeMemoryContract } from '../db/memory/index.js';
import {
  newRows,
  runStep,
  versionContract,
  writeRows,
  type AnyStep,
  type NewRows,
  type Step,
  type Surfaces,
  type VersionTable,
} from '../db/migrations/index.js';
import {
  canonical,
  fromStored,
  fromStoredSingle,
  splitVersionedName,
  type EntityDefinitionOf,
  type JsonValue,
  type StdTableContract,
} from '../db/std-table/index.js';

type Rows = Readonly<Record<string, readonly unknown[]>>;

const readRows = (
  { entities }: VersionTable,
  contract: StdTableContract,
): Effect.Effect<Rows, unknown> =>
  Effect.gen(function* () {
    const { items } = yield* contract.scanItems({
      limit: Number.MAX_SAFE_INTEGER,
    });
    const rows = yield* Effect.forEach(
      Object.entries(entities),
      ([key, entity]) => {
        const { name, kind, schema } = entity.meta as EntityDefinitionOf;
        return Effect.forEach(
          items.filter(({ meta }) => meta._e === name && !meta._d),
          (item) =>
            Effect.map(
              kind === 'single'
                ? fromStoredSingle(schema, item)
                : fromStored(schema, item),
              ({ value }): unknown => value,
            ),
        ).pipe(Effect.map((values) => [key, values] as const));
      },
    );
    return Object.fromEntries(rows);
  });

const inOrder = (rows: Rows): Rows =>
  Object.fromEntries(
    Object.entries(rows)
      .filter(([, values]) => values.length > 0)
      .sort(([left], [right]) => (left < right ? -1 : 1))
      .map(([key, values]) => [
        key,
        values
          .map((value) => [canonical(value as JsonValue), value] as const)
          .sort(([left], [right]) => (left < right ? -1 : 1))
          .map(([, value]) => value),
      ]),
  );

const asLists = (
  { entities }: VersionTable,
  rows: Readonly<Record<string, unknown>>,
): Rows =>
  Object.fromEntries(
    Object.entries(rows).map(([key, values]) => {
      const { kind } = entities[key]!.meta as EntityDefinitionOf;
      if (values === undefined) return [key, []];
      return [
        key,
        kind === 'keyed' && Array.isArray(values) ? values : [values],
      ];
    }),
  );

/**
 * Runs one migration step over the rows in `given`, in memory, and expects
 * exactly the rows in `expected`.
 *
 * The step runs twice, as a setup that starts again does, so one that makes
 * other rows the second time fails.
 */
export async function expectMigration<
  From extends string,
  To extends string,
  FromEntities extends Surfaces,
  ToEntities extends Surfaces,
>(
  step: Step<From, To, FromEntities, ToEntities>,
  rows: {
    readonly given: NewRows<FromEntities>;
    readonly expected: NewRows<ToEntities>;
  },
): Promise<void> {
  const any = step as unknown as AnyStep;
  const made = await Effect.runPromise(
    Effect.gen(function* () {
      const contract = makeMemoryContract(any.to.meta);
      const versionOf = ({ meta }: VersionTable) =>
        versionContract(
          contract,
          meta,
          splitVersionedName(meta.logicalName).version,
        );
      const from = versionOf(any.from);
      const to = versionOf(any.to);
      const clashes = yield* writeRows(
        from,
        yield* newRows(any.from, rows.given),
      );
      if (clashes.length > 0)
        return yield* Effect.fail(new Error(clashes.join('\n')));
      for (const runId of ['1', '2'])
        yield* runStep(any, { runId, parts: 1, records: contract, from, to });
      return yield* readRows(any.to, to);
    }),
  );
  expect(inOrder(made)).toEqual(inOrder(asLists(any.to, rows.expected)));
}
