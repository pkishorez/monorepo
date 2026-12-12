import { Data, Effect, Schedule } from 'effect';
import type { TableDefinition } from '../../std-table/index.js';
import type {
  DynamoDBClient,
  KeySchemaElement,
} from '../shared/client/index.js';
import { getTableDefinition } from './table-definition.js';

export class DynamoDBNativeError extends Data.TaggedError(
  'DynamoDBNativeError',
)<{
  readonly operation: string;
  readonly cause: unknown;
}> {}

type DynamoTable = Pick<
  TableDefinition,
  'primary' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
>;

const isTagged = (cause: unknown, tag: string): boolean =>
  typeof cause === 'object' &&
  cause !== null &&
  '_tag' in cause &&
  (cause as { _tag: unknown })._tag === tag;

const setupError = (cause: unknown) =>
  new DynamoDBNativeError({ operation: 'setup', cause });

export const ensureDynamoTable = (
  client: DynamoDBClient,
  table: DynamoTable,
  tableName: string,
): Effect.Effect<void, DynamoDBNativeError> =>
  client
    .createTable({ TableName: tableName, ...getTableDefinition(table) })
    .pipe(
      Effect.asVoid,
      Effect.catch((cause) =>
        isTagged(cause, 'ResourceInUseException')
          ? Effect.void
          : Effect.fail(cause),
      ),
      Effect.andThen(
        client.describeTable({ TableName: tableName }).pipe(
          Effect.flatMap((output) =>
            output.Table?.TableStatus === 'ACTIVE'
              ? Effect.void
              : Effect.fail({ _tag: 'TableNotActive' as const }),
          ),
          Effect.retry({
            while: (cause) => isTagged(cause, 'TableNotActive'),
            schedule: Schedule.spaced('500 millis'),
            times: 120,
          }),
        ),
      ),
      Effect.mapError(setupError),
    );

/** One index of a live table: its name and key attributes. */
export interface DynamoIndexKeys {
  readonly name: string;
  readonly pk: string;
  readonly sk: string;
}

export interface DynamoTableKeys {
  readonly primary: { readonly pk: string; readonly sk: string };
  readonly localSecondaryIndexes: readonly DynamoIndexKeys[];
  readonly globalSecondaryIndexes: readonly DynamoIndexKeys[];
}

const keysOf = (schema: readonly KeySchemaElement[] | undefined) => ({
  pk: schema?.find((key) => key.KeyType === 'HASH')?.AttributeName ?? '',
  sk: schema?.find((key) => key.KeyType === 'RANGE')?.AttributeName ?? '',
});

const indexKeys = (
  indexes:
    | readonly {
        readonly IndexName?: string;
        readonly KeySchema?: readonly KeySchemaElement[];
      }[]
    | undefined,
): DynamoIndexKeys[] =>
  (indexes ?? []).map((index) => ({
    name: index.IndexName ?? '',
    ...keysOf(index.KeySchema),
  }));

export const describeDynamoTable = (
  client: DynamoDBClient,
  tableName: string,
): Effect.Effect<DynamoTableKeys | undefined, DynamoDBNativeError> =>
  client.describeTable({ TableName: tableName }).pipe(
    Effect.map(({ Table }) => ({
      primary: keysOf(Table?.KeySchema),
      localSecondaryIndexes: indexKeys(Table?.LocalSecondaryIndexes),
      globalSecondaryIndexes: indexKeys(Table?.GlobalSecondaryIndexes),
    })),
    Effect.catch((cause) =>
      isTagged(cause, 'ResourceNotFoundException')
        ? Effect.succeed(undefined)
        : Effect.fail(
            new DynamoDBNativeError({ operation: 'describe', cause }),
          ),
    ),
  );

export { getTableDefinition } from './table-definition.js';
export type { DynamoTableTopology } from './table-definition.js';
