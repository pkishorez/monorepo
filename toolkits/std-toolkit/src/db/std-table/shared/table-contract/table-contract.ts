import type { Effect } from 'effect';
import { Context, Data, Layer, Schema } from 'effect';

/**
 * Entity names starting with this belong to std-toolkit: the table's own
 * snapshot, kept as internal entities. Table-wide reads and removals skip them.
 */
export const INTERNAL_ENTITY_PREFIX = '__';

export const isInternalEntity = (entity: string): boolean =>
  entity.startsWith(INTERNAL_ENTITY_PREFIX);

export interface StoredKey {
  readonly pk: string;
  readonly sk: string;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonObject
  | readonly JsonValue[];
export interface JsonObject {
  readonly [key: string]: JsonValue;
}
export type StoredData = JsonObject & { readonly _v: string };

export interface StoredItemMeta {
  readonly _e: string;
  readonly _u: string;
  readonly _d: boolean;
}

export interface StoredItem extends StoredKey {
  readonly meta: StoredItemMeta;
  readonly data: StoredData;
  readonly keys: Readonly<Record<string, string>>;
}

export const StoredKeySchema: Schema.Codec<StoredKey> = Schema.Struct({
  pk: Schema.String,
  sk: Schema.String,
});

export const StoredDataSchema = Schema.declare<StoredData>(
  (input): input is StoredData =>
    typeof input === 'object' &&
    input !== null &&
    !Array.isArray(input) &&
    '_v' in input &&
    typeof input._v === 'string',
);

export const StoredItemSchema: Schema.Codec<StoredItem> = Schema.Struct({
  pk: Schema.String,
  sk: Schema.String,
  meta: Schema.Struct({
    _e: Schema.String,
    _u: Schema.String,
    _d: Schema.Boolean,
  }),
  data: StoredDataSchema,
  keys: Schema.Record(Schema.String, Schema.String),
});

export type ItemCondition =
  | { readonly kind: 'not-exists' }
  | { readonly kind: 'exists' }
  | { readonly kind: 'updated'; readonly value: string };

export interface ConditionalPut {
  readonly item: StoredItem;
  readonly condition?: ItemCondition;
}

export interface TransactPut extends ConditionalPut {
  readonly kind: 'put';
}

export interface TransactCheck {
  readonly kind: 'check';
  readonly key: StoredKey;
  readonly condition: ItemCondition;
}

export type TransactItem = TransactPut | TransactCheck;

export const transactItemKey = (item: TransactItem): StoredKey =>
  item.kind === 'put' ? item.item : item.key;

export type ItemOutcomeStatus = 'passed' | 'failed' | 'not-evaluated';

export interface ItemOutcome {
  readonly status: ItemOutcomeStatus;
  readonly detail?: string;
}

export const conditionHolds = (
  condition: ItemCondition | undefined,
  current: { readonly _u: string } | undefined,
): boolean => {
  if (condition === undefined) return true;
  if (condition.kind === 'not-exists') return current === undefined;
  if (condition.kind === 'exists') return current !== undefined;
  return current?._u === condition.value;
};

export const itemOutcomes = (
  total: number,
  failedIndex: number,
  detail?: string,
): readonly ItemOutcome[] =>
  Array.from({ length: total }, (_, index) =>
    index < failedIndex
      ? { status: 'passed' as const }
      : index === failedIndex
        ? {
            status: 'failed' as const,
            ...(detail === undefined ? {} : { detail }),
          }
        : { status: 'not-evaluated' as const },
  );

export interface QueryPosition {
  readonly pk: string;
  readonly sk: string;
  readonly indexSk?: string;
}

export interface QueryRequest {
  readonly index?: string;
  readonly pk: string;
  readonly sort?:
    | {
        readonly operator: '=' | '<' | '<=' | '>' | '>=';
        readonly value: string;
      }
    | {
        readonly operator: 'between';
        readonly value: readonly [string, string];
      }
    | { readonly operator: 'beginsWith'; readonly value: string };
  readonly descending: boolean;
  readonly limit: number;
  readonly startAfter?: QueryPosition;
  /**
   * Reads every write that succeeded before the query, where the database
   * can read otherwise. DynamoDB can on the table and a local secondary
   * index, and refuses it on a global one.
   */
  readonly consistent?: boolean;
}

export interface QueryResult {
  readonly items: readonly StoredItem[];
  readonly hasMore: boolean;
}

export interface ScanRequest {
  readonly limit: number;
  readonly startAfter?: StoredKey;
  readonly segment?: number;
  readonly totalSegments?: number;
}

export interface ScanResult {
  readonly items: readonly StoredItem[];
  readonly hasMore: boolean;
}

export class ConditionFailure extends Data.TaggedError('ConditionFailure')<{
  readonly outcomes?: readonly ItemOutcome[];
}> {}

/** A single-item write failing its condition: one condition needs no report. */
export const conditionFailed = () => new ConditionFailure({});

/** A transacted item failing its condition at `index`, with every op's status. */
export const checkFailed = (
  total: number,
  index: number,
  condition: ItemCondition | undefined,
) =>
  new ConditionFailure({
    outcomes: itemOutcomes(total, index, condition?.kind),
  });
export class OperationFailure extends Data.TaggedError('OperationFailure')<{
  readonly cause: unknown;
}> {}

export type ContractFailure = ConditionFailure | OperationFailure;

export interface ReadOptions {
  readonly consistent?: boolean;
}

export interface StdTableContract {
  readonly getItem: (
    key: StoredKey,
    options?: ReadOptions,
  ) => Effect.Effect<StoredItem | null, ContractFailure>;
  readonly queryItems: (
    request: QueryRequest,
  ) => Effect.Effect<QueryResult, ContractFailure>;
  readonly scanItems: (
    request: ScanRequest,
  ) => Effect.Effect<ScanResult, ContractFailure>;
  readonly writeItem: (
    put: ConditionalPut,
  ) => Effect.Effect<void, ContractFailure>;
  readonly transactWriteItems: (
    items: readonly TransactItem[],
  ) => Effect.Effect<void, ContractFailure>;
  readonly hardDeleteItem: (
    key: StoredKey,
  ) => Effect.Effect<void, ContractFailure>;
  readonly hardDeleteEntityItems: (
    entity: string,
  ) => Effect.Effect<number, ContractFailure>;
  /** Every item but the internal entities' (see `isInternalEntity`), which describe the physical table, not its rows. */
  readonly hardDeleteAllItems: () => Effect.Effect<number, ContractFailure>;
}

declare const stdTableServiceType: unique symbol;
export interface StdTableService<Name extends string> {
  readonly contract: StdTableContract;
  readonly [stdTableServiceType]: Name;
}

const tags = new Map<
  string,
  Context.Service<StdTableService<string>, StdTableService<string>>
>();

export const StdTableService = <Name extends string>(logicalName: Name) => {
  let tag = tags.get(logicalName);
  if (tag === undefined) {
    tag = Context.Service<StdTableService<string>>(
      `@kestack/std-toolkit/db/StdTable/${logicalName}`,
    );
    tags.set(logicalName, tag);
  }
  return tag as unknown as Context.Service<
    StdTableService<Name>,
    StdTableService<Name>
  >;
};

export const contractLayer = <Name extends string>(
  logicalName: Name,
  contract: StdTableContract,
): Layer.Layer<StdTableService<Name>> =>
  Layer.succeed(StdTableService(logicalName), {
    contract,
  } as StdTableService<Name>);
