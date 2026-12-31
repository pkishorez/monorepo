import type { WebSocket } from '@alchemy.run/cloudflare';
import { Migrations } from '@kestack/std-toolkit/migrations';
import { StdTable, type DatabaseError } from '@kestack/std-toolkit/table';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import {
  DurableObjectSQLite,
  type DurableObjectSQLiteStorage,
} from '@kestack/std-toolkit/sqlite/durable-object';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { Effect, Option, Schema, Stream } from 'effect';

export interface StreamRequest {
  readonly _tag: 'Request';
  readonly id: string | number;
  readonly tag: string;
  readonly payload: unknown;
  readonly headers: ReadonlyArray<readonly [string, string]>;
  readonly traceId?: string;
  readonly spanId?: string;
  readonly sampled?: boolean;
}

export interface SavedStream {
  readonly request: StreamRequest;
  readonly checkpoint: Option.Option<unknown>;
}

const CONFIRM = 'I KNOW WHAT I AM DOING';

const Box = Schema.NullOr(Schema.Struct({ value: Schema.Unknown }));

const SocketRow = EntityESchema.make('RpcSocket', 'clientId', {
  connection: Box,
}).build();

const Request = Schema.Struct({
  _tag: Schema.Literal('Request'),
  id: Schema.Union([Schema.String, Schema.Finite]),
  tag: Schema.String,
  payload: Schema.Unknown,
  headers: Schema.Array(Schema.Array(Schema.String)),
  traceId: Schema.optionalKey(Schema.String),
  spanId: Schema.optionalKey(Schema.String),
  sampled: Schema.optionalKey(Schema.Boolean),
});

const StreamRow = EntityESchema.make('RpcStream', 'requestId', {
  clientId: Schema.String,
  request: Request,
  checkpoint: Box,
}).build();

const definition = StdTable.define('rpc_stream_store')
  .primary('pk', 'sk')
  .build();
const socketEntity = definition
  .entity(SocketRow)
  .primary({ pk: ['clientId'] })
  .build();
const streamEntity = definition
  .entity(StreamRow)
  .primary({ pk: ['clientId'] })
  .build();
const table = StdTable.make(definition, {
  sockets: socketEntity,
  streams: streamEntity,
});
const { sockets, streams } = table.entities;

const decodeAttachment = Schema.decodeUnknownOption(
  Schema.Struct({ clientId: Schema.Number }),
);

const ignore =
  (tag: 'ItemAlreadyExists' | 'NoItemToUpdate') =>
  <A, R>(effect: Effect.Effect<A, DatabaseError, R>) =>
    effect.pipe(
      Effect.asVoid,
      Effect.catchIf(
        (error) => error.reason._tag === tag,
        () => Effect.void,
      ),
    );

const box = (value: unknown) => (value === undefined ? null : { value });

export const makeStreamStore = Effect.fnUntraced(function* (
  storage: DurableObjectSQLiteStorage,
) {
  const at = {
    database: DurableObjectSQLite.database({ storage }),
    tableName: table.meta.logicalName,
  };
  yield* Effect.orDie(
    SQLite.setup(Migrations.make(table), {
      ...at,
      mode: 'disposable',
    }),
  );
  const tableLayer = SQLite.layer(table, at);

  const run = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    effect.pipe(Effect.provide(tableLayer), Effect.orDie) as Effect.Effect<A>;

  const streamsOf = (clientId: string) =>
    Effect.gen(function* () {
      const rows = [];
      let page = yield* streams.query('primary', {
        pk: { clientId },
        '>=': null,
      });
      rows.push(...page.items);
      while (page.hasMore) {
        page = yield* streams.query(
          'primary',
          { pk: { clientId }, '>=': null },
          { after: page.items.at(-1)! },
        );
        rows.push(...page.items);
      }
      return rows;
    });

  const forget = (clientId: string) =>
    Effect.gen(function* () {
      for (const row of yield* streamsOf(clientId)) {
        yield* streams.danger.hardDelete(
          { clientId, requestId: row.value.requestId },
          CONFIRM,
        );
      }
      yield* sockets.danger
        .hardDelete({ clientId }, CONFIRM)
        .pipe(ignore('NoItemToUpdate'));
    });

  return {
    connect: (socket: WebSocket, clientId: number, connection: unknown) =>
      run(
        Effect.gen(function* () {
          const id = String(clientId);
          yield* forget(id);
          yield* sockets.insert({ clientId: id, connection: box(connection) });
          socket.serializeAttachment({ clientId });
        }),
      ),
    load: (socket: WebSocket) =>
      run(
        Effect.gen(function* () {
          const attachment = decodeAttachment(
            socket.deserializeAttachment<unknown>(),
          );
          if (Option.isNone(attachment)) return Option.none();
          const clientId = String(attachment.value.clientId);
          const record = yield* sockets.get({ clientId });
          if (record === null) return Option.none();
          const rows = yield* streamsOf(clientId);
          return Option.some({
            clientId: attachment.value.clientId,
            connection: record.value.connection?.value,
            streams: rows.map(({ value }) => ({
              request: {
                ...value.request,
                headers: value.request.headers.map(
                  ([name = '', header = '']) => [name, header] as const,
                ),
              },
              checkpoint:
                value.checkpoint === null
                  ? Option.none()
                  : Option.some(value.checkpoint.value),
            })),
          });
        }),
      ),
    start: (clientId: number, request: StreamRequest) =>
      run(
        streams
          .insert({
            clientId: String(clientId),
            requestId: String(request.id),
            request,
            checkpoint: null,
          })
          .pipe(ignore('ItemAlreadyExists')),
      ),
    getCheckpoint: (clientId: number, requestId: string | number) =>
      run(
        streams
          .get({ clientId: String(clientId), requestId: String(requestId) })
          .pipe(
            Effect.map((row) =>
              row === null || row.value.checkpoint === null
                ? Option.none()
                : Option.some(row.value.checkpoint.value),
            ),
          ),
      ),
    putCheckpoint: (
      clientId: number,
      requestId: string | number,
      checkpoint: unknown,
    ) =>
      run(
        streams
          .getAndUpdate(
            { clientId: String(clientId), requestId: String(requestId) },
            { checkpoint: { value: checkpoint } },
            { lastWriteWins: true },
          )
          .pipe(ignore('NoItemToUpdate')),
      ),
    end: (clientId: number, requestId: string | number) =>
      run(
        streams.danger
          .hardDelete(
            { clientId: String(clientId), requestId: String(requestId) },
            CONFIRM,
          )
          .pipe(ignore('NoItemToUpdate')),
      ),
    forget: (clientId: number) => run(forget(String(clientId))),
    reconcile: (live: ReadonlySet<number>) =>
      run(
        Effect.gen(function* () {
          const alive = new Set([...live].map(String));
          const rows = yield* Stream.runCollect(StdTable.scan(table));
          for (const { meta, data } of rows) {
            const clientId = String(data.clientId);
            if (alive.has(clientId)) continue;
            if (meta._e === SocketRow.name)
              yield* sockets.danger
                .hardDelete({ clientId }, CONFIRM)
                .pipe(ignore('NoItemToUpdate'));
            else if (meta._e === StreamRow.name)
              yield* streams.danger
                .hardDelete(
                  { clientId, requestId: String(data.requestId) },
                  CONFIRM,
                )
                .pipe(ignore('NoItemToUpdate'));
          }
        }),
      ),
  };
});
