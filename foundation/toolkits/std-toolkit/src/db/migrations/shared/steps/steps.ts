import type { Effect } from 'effect';
import type { EntityMeta } from '../../../../core/index.js';
import {
  splitVersionedName,
  type StdTableMeta,
  type StdTableService,
} from '../../../std-table/index.js';
import type { NextVersion } from '../versions/index.js';

export type Surfaces = Readonly<Record<string, { readonly meta: unknown }>>;

/** One version of a table, as `StdTable.make` gives it. */
export interface VersionTable<
  Name extends string = string,
  Entities extends Surfaces = Surfaces,
> {
  readonly meta: Pick<
    StdTableMeta<Name>,
    | 'logicalName'
    | 'primary'
    | 'localSecondaryIndexes'
    | 'globalSecondaryIndexes'
    | 'entities'
  >;
  readonly entities: Entities;
}

type ValueOf<Surface> = Surface extends {
  readonly meta: { readonly schema: { readonly Type: infer Value } };
}
  ? Value
  : never;

type IsSame<A, B> = [A, B] extends [B, A] ? true : false;

type MadeRows<Surface> = Surface extends {
  readonly meta: { readonly kind: 'single' };
}
  ? ValueOf<Surface>
  : ValueOf<Surface> | readonly ValueOf<Surface>[];

/** The rows one old row becomes, by the name each entity has in the new table. */
export type NewRows<To extends Surfaces> = {
  readonly [K in keyof To]?: MadeRows<To[K]>;
};

interface OldRow<Value> {
  readonly value: Value;
  readonly meta: EntityMeta;
}

type MapRow<Name extends string, From, To extends Surfaces> = (
  row: OldRow<ValueOf<From>>,
) => NewRows<To> | Effect.Effect<NewRows<To>, unknown, StdTableService<Name>>;

/**
 * What becomes of each entity of the old version: a function from one row to
 * the new ones, `'keep'` where both versions hold the same value, or `'drop'`.
 */
type Mapping<
  Name extends string,
  From extends Surfaces,
  To extends Surfaces,
> = {
  readonly [K in keyof From]:
    | MapRow<Name, From[K], To>
    | 'drop'
    | (K extends keyof To
        ? IsSame<ValueOf<From[K]>, ValueOf<To[K]>> extends true
          ? 'keep'
          : never
        : never);
};

/** One step between two versions of a table, made by `Migrations.step`. */
export interface Step<
  From extends string = string,
  To extends string = string,
  FromEntities extends Surfaces = Surfaces,
  ToEntities extends Surfaces = Surfaces,
> {
  readonly from: VersionTable<From, FromEntities>;
  readonly to: VersionTable<To, ToEntities>;
  readonly mapping: Readonly<Record<string, unknown>>;
}

export interface AnyStep {
  readonly from: VersionTable;
  readonly to: VersionTable;
  readonly mapping: Readonly<
    Record<
      string,
      | 'keep'
      | 'drop'
      | ((
          row: OldRow<unknown>,
        ) =>
          | Readonly<Record<string, unknown>>
          | Effect.Effect<
              Readonly<Record<string, unknown>>,
              unknown,
              StdTableService<string>
            >)
    >
  >;
}

const indexes = ({ meta }: VersionTable) =>
  Object.values({
    ...meta.localSecondaryIndexes,
    ...meta.globalSecondaryIndexes,
  });

const assertSameKeys = (from: VersionTable, to: VersionTable) => {
  const { name } = splitVersionedName(from.meta.logicalName);
  const [left, right] = [from.meta.primary, to.meta.primary];
  if (left.pk !== right.pk || left.sk !== right.sk)
    throw new Error(
      `Table "${name}": every version is kept in one physical table, so its primary attributes stay (${left.pk}, ${left.sk}). Change what goes in them instead.`,
    );
  const next = indexes(to);
  const changed = indexes(from).filter(
    (index) =>
      !next.some(
        (same) =>
          same.name === index.name &&
          same.kind === index.kind &&
          same.pk === index.pk &&
          same.sk === index.sk,
      ),
  );
  if (changed.length > 0)
    throw new Error(
      `Table "${name}": every version is kept in one physical table, so a later one must also declare ${changed.map((index) => `"${index.name}"`).join(', ')}, with the same attributes.`,
    );
  const before = Object.keys(from.meta.localSecondaryIndexes);
  const after = Object.keys(to.meta.localSecondaryIndexes).filter((each) =>
    before.includes(each),
  );
  if (before.join() !== after.join())
    throw new Error(
      `Table "${name}": every version is kept in one physical table, so its local indexes stay in the order ${before.join(', ')}. DynamoDB would replace the table for another order.`,
    );
};

export const checkStep = (step: AnyStep): void => {
  const from = splitVersionedName(step.from.meta.logicalName);
  const to = splitVersionedName(step.to.meta.logicalName);
  if (from.name !== to.name || to.version !== from.version + 1)
    throw new Error(
      `A step moves a table to its next version, not from ${from.name} v${from.version} to ${to.name} v${to.version}`,
    );
  assertSameKeys(step.from, step.to);
  const missing = Object.keys(step.from.entities).filter(
    (key) => !Object.hasOwn(step.mapping, key),
  );
  if (missing.length > 0)
    throw new Error(
      `The step from ${from.name} v${from.version} says nothing of ${missing.map((key) => `"${key}"`).join(', ')}`,
    );
};

export const makeStep = <
  FromName extends string,
  FromEntities extends Surfaces,
  ToEntities extends Surfaces,
>(
  from: VersionTable<FromName, FromEntities>,
  to: VersionTable<NextVersion<FromName>, ToEntities>,
  mapping: Mapping<FromName, FromEntities, ToEntities>,
): Step<FromName, NextVersion<FromName>, FromEntities, ToEntities> => {
  const step = { from, to, mapping };
  checkStep(step as unknown as AnyStep);
  return Object.freeze(step) as unknown as Step<
    FromName,
    NextVersion<FromName>,
    FromEntities,
    ToEntities
  >;
};
