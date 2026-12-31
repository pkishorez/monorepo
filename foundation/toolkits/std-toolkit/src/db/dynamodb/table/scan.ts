import { Effect, Schema } from 'effect';
import type { ScanRequest } from '../../std-table/index.js';
import type {
  DynamoDBClient,
  ScanInput,
  ScanOutput,
} from '../shared/client/index.js';
import { contractFailure } from './failure.js';
import type { NativeItem, ItemSchema } from './item-schema/index.js';
import type { TableDefinition } from '../../std-table/index.js';

type DynamoTable = Pick<
  TableDefinition,
  'primary' | 'localSecondaryIndexes' | 'globalSecondaryIndexes'
>;

const hasNextPage = ({ LastEvaluatedKey }: ScanOutput) =>
  LastEvaluatedKey !== undefined && Object.keys(LastEvaluatedKey).length > 0;

export const scanItems = (
  client: DynamoDBClient,
  table: DynamoTable,
  tableName: string,
  schema: ItemSchema,
  request: ScanRequest,
) => {
  const readPage = (startKey: ScanInput['ExclusiveStartKey']) =>
    client.scan({
      TableName: tableName,
      Limit: request.limit,
      ...(request.consistent === undefined
        ? {}
        : { ConsistentRead: request.consistent }),
      ...(request.totalSegments === undefined
        ? {}
        : {
            TotalSegments: request.totalSegments,
            Segment: request.segment ?? 0,
          }),
      ...(startKey === undefined ? {} : { ExclusiveStartKey: startKey }),
    });
  const readUntilItems = (
    startKey: ScanInput['ExclusiveStartKey'],
  ): ReturnType<typeof readPage> =>
    Effect.flatMap(readPage(startKey), (page) =>
      (page.Items ?? []).length === 0 && hasNextPage(page)
        ? readUntilItems(page.LastEvaluatedKey)
        : Effect.succeed(page),
    );
  const startKey =
    request.startAfter === undefined
      ? undefined
      : {
          [table.primary.pk]: { S: request.startAfter.pk },
          [table.primary.sk]: { S: request.startAfter.sk },
        };
  return readUntilItems(startKey).pipe(
    Effect.mapError(contractFailure),
    Effect.flatMap((result) =>
      Effect.forEach(result.Items ?? [], (item) =>
        Schema.encodeEffect(schema)(item as NativeItem),
      ).pipe(
        Effect.map((items) => ({ items, hasMore: hasNextPage(result) })),
        Effect.mapError(contractFailure),
      ),
    ),
  );
};
