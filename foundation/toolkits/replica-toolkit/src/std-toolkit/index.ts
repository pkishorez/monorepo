import { Schema, SchemaTransformation } from 'effect';
import type { EntityMeta, SingleEntityMeta } from '@kestack/std-toolkit/core';
import type {
  AnyEntityESchema,
  AnyUnkeyedESchema,
} from '@kestack/std-toolkit/eschema';

/** Turns a std-toolkit envelope `{ value, meta }`, as a std-toolkit backend sends it, into the row a sync strategy or `fetch` returns. */
export const stdRow = <
  T extends object,
  M extends SingleEntityMeta | EntityMeta,
>(entity: {
  readonly value: T;
  readonly meta: M;
}): StdRowOf<T, M> =>
  ('_d' in entity.meta
    ? { ...entity.value, _u: entity.meta._u, _d: entity.meta._d }
    : { ...entity.value, _u: entity.meta._u }) as StdRowOf<T, M>;

const flatten = (
  envelope: Schema.Top,
  fields: Schema.Struct.Fields,
  meta: Schema.Struct.Fields,
  toMeta: (row: Record<string, unknown>) => {
    readonly value: Record<string, unknown>;
    readonly meta: Record<string, unknown>;
  },
) =>
  (envelope as Schema.Codec<any, any>).pipe(
    Schema.decodeTo(
      Schema.toType(Schema.Struct({ ...fields, ...meta })),
      SchemaTransformation.transform({
        decode: (entity: any) => stdRow(entity) as any,
        encode: (row: any) => toMeta(row),
      }),
    ),
  );

/** The `schema`, `id`, `version` (from `_u`) and `deleted` (from `_d`) options of `Replica.collection` for a std-toolkit EntityESchema. */
export const stdEntity = <S extends AnyEntityESchema>(
  eschema: S,
): StdEntityOptions<S> => ({
  schema: flatten(
    eschema.entity,
    eschema.fields,
    { _u: Schema.String, _d: Schema.Boolean },
    ({ _u, _d, ...value }) => ({
      value,
      meta: { _e: eschema.name, _v: eschema.latestVersion, _u, _d },
    }),
  ) as unknown as StdEntityOptions<S>['schema'],
  id: eschema.idField,
  version: (row) => row._u,
  deleted: (row) => row._d,
});

/** The `schema` and `version` (from `_u`) options of `Replica.single` for a std-toolkit ESchema kept as a SingleEntity. */
export const stdSingle = <S extends AnyUnkeyedESchema>(
  eschema: S,
): StdSingleOptions<S> => ({
  schema: flatten(
    eschema.singleEntity,
    eschema.fields,
    { _u: Schema.String },
    ({ _u, ...value }) => ({
      value,
      meta: { _e: eschema.name, _v: eschema.latestVersion, _u },
    }),
  ) as unknown as StdSingleOptions<S>['schema'],
  version: (row) => row._u,
});

/** A std-toolkit Entity as a Replica row: its value's fields, with `_u` and `_d` from its meta. */
export type StdRow<T> = T & { readonly _u: string; readonly _d: boolean };

/** A std-toolkit SingleEntity as a Replica row: its value's fields, with `_u` from its meta. */
export type StdSingleRow<T> = T & { readonly _u: string };

/** The row `stdRow` makes from an envelope: `StdRow` for an Entity, `StdSingleRow` for a SingleEntity. */
export type StdRowOf<T, M> = M extends EntityMeta ? StdRow<T> : StdSingleRow<T>;

/** What a row is kept as on disk: the std-toolkit envelope, value written by its ESchema. */
export interface StdEncoded<E, M> {
  readonly value: Omit<E, '_v'>;
  readonly meta: M;
}

/** What `stdEntity` gives `Replica.collection`. */
export interface StdEntityOptions<S extends AnyEntityESchema> {
  readonly schema: Schema.Codec<
    StdRow<S['Type']>,
    StdEncoded<S['Encoded'], EntityMeta>
  >;
  readonly id: S['idField'];
  readonly version: (row: StdRow<S['Type']>) => string;
  readonly deleted: (row: StdRow<S['Type']>) => boolean;
}

/** What `stdSingle` gives `Replica.single`. */
export interface StdSingleOptions<S extends AnyUnkeyedESchema> {
  readonly schema: Schema.Codec<
    StdSingleRow<S['Type']>,
    StdEncoded<S['Encoded'], SingleEntityMeta>
  >;
  readonly version: (row: StdSingleRow<S['Type']>) => string;
}
