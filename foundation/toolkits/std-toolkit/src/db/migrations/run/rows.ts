import { Cause, Effect } from 'effect';
import { nextUlid } from '../../../core/index.js';
import {
  fromStored,
  fromStoredSingle,
  makeStoredItem,
  singleKey,
  toStored,
  toStoredSingle,
  type EntityDefinitionOf,
  type StoredItem,
} from '../../std-table/index.js';
import type { AnyStep, VersionTable } from '../shared/steps/index.js';

type Stamp = Omit<StoredItem['meta'], '_e'>;

const definitionOf = (table: VersionTable, key: string) =>
  (table.entities[key] as { readonly meta: EntityDefinitionOf } | undefined)
    ?.meta;

const encodeRow = (
  definition: EntityDefinitionOf,
  value: object,
  stamp: Stamp,
) =>
  Effect.gen(function* () {
    const meta = { _e: definition.name, ...stamp };
    if (definition.kind === 'single') {
      const encoded = yield* toStoredSingle(
        definition.schema,
        value,
        definition.name,
        meta,
      );
      return {
        ...singleKey(definition.name),
        meta,
        data: encoded.value,
        keys: {},
      } satisfies StoredItem;
    }
    const encoded = yield* toStored(
      definition.schema,
      value,
      definition.name,
      meta,
    );
    return makeStoredItem(definition, value, encoded, stamp._u, stamp._d);
  });

export const newRows = (
  to: VersionTable,
  made: Readonly<Record<string, unknown>>,
) =>
  Effect.forEach(Object.entries(made), ([key, values]) => {
    const definition = definitionOf(to, key);
    if (definition === undefined)
      return Effect.fail(
        new Error(`the new version has no entity called "${key}"`),
      );
    if (values === undefined) return Effect.succeed([]);
    const list =
      definition.kind === 'keyed' && Array.isArray(values) ? values : [values];
    return Effect.forEach(list, (value: object) =>
      Effect.flatMap(nextUlid, (_u) =>
        encodeRow(definition, value, { _u, _d: false }),
      ),
    );
  }).pipe(Effect.map((rows) => rows.flat()));

export type Moved =
  | { readonly kind: 'rows'; readonly rows: readonly StoredItem[] }
  | { readonly kind: 'dropped' }
  | { readonly kind: 'failed'; readonly why: string };

const DROPPED: Moved = { kind: 'dropped' };

const why = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return error instanceof Error ? error.message : JSON.stringify(error);
};

export const moveRow = (step: AnyStep) => {
  const byName = new Map(
    Object.keys(step.from.entities).map((key) => [
      definitionOf(step.from, key)!.name,
      key,
    ]),
  );
  return (item: StoredItem) =>
    Effect.gen(function* () {
      const key = byName.get(item.meta._e);
      if (key === undefined)
        return yield* Effect.fail(
          new Error('the old version has no such entity'),
        );
      const rule = step.mapping[key]!;
      if (rule === 'drop') return DROPPED;
      if (item.meta._d && rule !== 'keep') return DROPPED;
      const definition = definitionOf(step.from, key)!;
      const old =
        definition.kind === 'single'
          ? yield* fromStoredSingle(definition.schema, item)
          : yield* fromStored(definition.schema, item);
      if (rule === 'keep') {
        const { _u, _d } = item.meta;
        const kept = yield* encodeRow(definitionOf(step.to, key)!, old.value, {
          _u,
          _d,
        });
        return { kind: 'rows', rows: [kept] } satisfies Moved;
      }
      const made = rule({
        value: old.value,
        meta: { ...item.meta, _v: old.meta._v },
      });
      const rows = yield* newRows(
        step.to,
        Effect.isEffect(made) ? yield* made : made,
      );
      return { kind: 'rows', rows } satisfies Moved;
    }).pipe(
      Effect.catchCause((cause) =>
        Cause.hasInterrupts(cause)
          ? Effect.failCause(cause as Cause.Cause<never>)
          : Effect.succeed<Moved>({
              kind: 'failed',
              why: `${item.meta._e} ${item.pk} ${item.sk}: ${why(cause)}`,
            }),
      ),
    );
};
