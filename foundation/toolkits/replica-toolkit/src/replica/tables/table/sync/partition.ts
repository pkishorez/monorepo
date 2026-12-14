import { IR } from '@tanstack/db';
import type { Strategy } from './strategies/index.js';

export type Clause = Readonly<Record<string, ReadonlyArray<unknown>>>;

export type Where = ReadonlyArray<Clause>;

export interface PartitionDef<Keys, Row, R> {
  readonly fields: ReadonlyArray<string> | null;
  readonly sync: ((keys: Keys) => Strategy<Row, R>) | null;
}

export interface PartKey {
  readonly index: number;
  readonly values: ReadonlyArray<unknown>;
}

export type Plan =
  | { readonly _tag: 'Planned'; readonly keys: ReadonlyArray<PartKey> }
  | { readonly _tag: 'Unplanned'; readonly message: string };

const all: Where = [{}];

const eq = (field: string, value: unknown): Where => [{ [field]: [value] }];

const inArray = (field: string, values: ReadonlyArray<unknown>): Where => [
  { [field]: values },
];

const meet = (left: Clause, right: Clause): Clause | null => {
  const merged: Record<string, ReadonlyArray<unknown>> = { ...left };
  for (const [field, values] of Object.entries(right)) {
    const kept = merged[field];
    if (kept === undefined) merged[field] = values;
    else {
      const both = kept.filter((value) =>
        values.some((other) => Object.is(other, value)),
      );
      if (both.length === 0) return null;
      merged[field] = both;
    }
  }
  return merged;
};

const and = (...wheres: ReadonlyArray<Where>): Where =>
  wheres.reduce<Where>(
    (left, right) =>
      left.flatMap((a) =>
        right.flatMap((b) => {
          const met = meet(a, b);
          return met === null ? [] : [met];
        }),
      ),
    all,
  );

const or = (...wheres: ReadonlyArray<Where>): Where => wheres.flat();

const fieldOf = (
  expression: IR.BasicExpression,
  alias: string | undefined,
): string | null => {
  if (expression.type !== 'ref') return null;
  const path =
    alias !== undefined && expression.path[0] === alias
      ? expression.path.slice(1)
      : IR.getPropRefPropertyPath(expression);
  return path.length === 1 ? path[0]! : null;
};

const valueOf = (
  expression: IR.BasicExpression,
): { readonly value: unknown } | null =>
  expression.type === 'val' ? { value: expression.value } : null;

const fromExpression = (
  expression: IR.BasicExpression | undefined,
  alias?: string,
): Where => {
  if (expression === undefined || expression.type !== 'func') return all;
  const [left, right] = expression.args;
  switch (expression.name) {
    case 'and':
      return and(...expression.args.map((arg) => fromExpression(arg, alias)));
    case 'or':
      return or(...expression.args.map((arg) => fromExpression(arg, alias)));
    case 'eq': {
      if (left === undefined || right === undefined) return all;
      const field = fieldOf(left, alias) ?? fieldOf(right, alias);
      const given = valueOf(right) ?? valueOf(left);
      return field === null || given === null ? all : eq(field, given.value);
    }
    case 'in': {
      if (left === undefined || right === undefined) return all;
      const field = fieldOf(left, alias);
      const given = valueOf(right);
      return field === null || given === null || !Array.isArray(given.value)
        ? all
        : inArray(field, given.value as ReadonlyArray<unknown>);
    }
    default:
      return all;
  }
};

const onlyOn = (expression: IR.BasicExpression, alias: string) =>
  IR.collectPropRefs(expression).every((ref) => ref.path[0] === alias);

const aliased = (expression: IR.BasicExpression, alias: string): Where => {
  if (expression.type === 'func' && expression.name === 'and')
    return and(...expression.args.map((arg) => aliased(arg, alias)));
  return onlyOn(expression, alias) ? fromExpression(expression, alias) : all;
};

const forAlias = (
  expressions: ReadonlyArray<IR.BasicExpression>,
  alias: string,
): Where => and(...expressions.map((expression) => aliased(expression, alias)));

export const Where = { all, eq, inArray, and, or, fromExpression, forAlias };

const product = (
  lists: ReadonlyArray<ReadonlyArray<unknown>>,
): ReadonlyArray<ReadonlyArray<unknown>> =>
  lists.reduce<ReadonlyArray<ReadonlyArray<unknown>>>(
    (tuples, list) =>
      tuples.flatMap((tuple) => list.map((value) => [...tuple, value])),
    [[]],
  );

export const ID_FIELD = '$id';

export const partKeyOf = (key: PartKey): string =>
  key.index < 0 ? '*' : `${key.index}:${JSON.stringify(key.values)}`;

export const same = (left: unknown, right: unknown) =>
  Object.is(left, right) ||
  (left === null && right === undefined) ||
  (left === undefined && right === null);

export const covers = (
  partitions: ReadonlyArray<PartitionDef<any, any, any>>,
  key: PartKey,
  id: string,
  row: object,
): boolean => {
  if (key.index < 0) return true;
  const fields = partitions[key.index]?.fields ?? null;
  if (fields === null) return true;
  return fields.every((field, at) =>
    field === ID_FIELD
      ? id === key.values[at]
      : same((row as Record<string, unknown>)[field], key.values[at]),
  );
};

export const plan = (
  partitions: ReadonlyArray<{ readonly fields: ReadonlyArray<string> | null }>,
  where: Where,
  cachedOnly: boolean,
): Plan => {
  const keys = new Map<string, PartKey>();
  for (const clause of where) {
    const index = partitions.findIndex(
      ({ fields }) =>
        fields === null || fields.every((field) => field in clause),
    );
    if (index < 0) {
      if (!cachedOnly)
        return {
          _tag: 'Unplanned',
          message: `no partition serves a read on ${JSON.stringify(Object.keys(clause))}: add Partition.all, narrow the where, or read it .cachedOnly()`,
        };
      keys.set('*', { index: -1, values: [] });
      continue;
    }
    const fields = partitions[index]!.fields ?? [];
    for (const values of product(fields.map((field) => clause[field] ?? []))) {
      const key = { index, values };
      keys.set(partKeyOf(key), key);
    }
  }
  return { _tag: 'Planned', keys: [...keys.values()] };
};

const by = <const F extends string, Keys, Row, R = never>(
  fields: ReadonlyArray<F>,
  sync: (keys: Keys & { readonly [K in F]: any }) => Strategy<Row, R>,
): PartitionDef<Keys, Row, R> => ({
  fields,
  sync: sync as (keys: Keys) => Strategy<Row, R>,
});

const allOf = <Keys, Row, R = never>(
  sync: (keys: Keys) => Strategy<Row, R>,
): PartitionDef<Keys, Row, R> => ({ fields: null, sync });

export const Partition = { by, all: allOf };
