import type * as cf from '@cloudflare/workers-types';
import { DurableObject } from 'cloudflare:workers';
import { Clock, Context, Effect, Layer, Schema, Scope } from 'effect';
import { HttpServerRequest, HttpServerResponse } from 'effect/http';
import type { Principal } from '@kestack/auth-toolkit';
import { authAs } from '@kestack/auth-toolkit/server';
import { server as httpServer } from '@kestack/rpc-toolkit/rpc/http';
import {
  fromDurableObjectState,
  server as socketServer,
  sqliteStreamStore,
  type HibernatingSocket,
} from '@kestack/rpc-toolkit/rpc/websocket';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeDurableObjectSQLite } from '@kestack/std-toolkit/db/sqlite/durable-object';
import { vaultRecords, vaultTable } from './db/index.ts';
import { OPEN_PATH, OpenApi, VaultApi } from './rpc/contract/index.ts';
import { openHandlers } from './rpc/open/real/index.ts';
import { vaultHandlers } from './rpc/vault/real/index.ts';

export const CALLER_HEADER = 'x-just-in-case-caller';

const User = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  name: Schema.String,
});

export const Caller = Schema.NullOr(User);
export type Caller = typeof Caller.Type;

const CallerRef = Context.Reference<Caller>('JustInCase/Caller', {
  defaultValue: () => null,
});

const decodeCaller = Schema.decodeUnknownOption(Schema.fromJsonString(Caller));

const unauthenticated = HttpServerResponse.text('Sign in first', {
  status: 401,
});

const callerOf = (request: HttpServerRequest.HttpServerRequest) => {
  const told = request.headers[CALLER_HEADER];
  const caller =
    told === undefined ? null : (decodeCaller(told).valueOrUndefined ?? null);
  return caller === null
    ? Effect.fail(unauthenticated)
    : Effect.succeed(caller);
};

const NEVER = new Date('9999-12-31T00:00:00.000Z');

const principalOf = (user: typeof User.Type): Principal => ({
  kind: 'session',
  user,
  session: { id: 'socket', expiresAt: NEVER },
});

const tokenOf = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};

const wrap = (ws: cf.WebSocket): HibernatingSocket => ({
  ws,
  close: (code, reason) => Effect.sync(() => ws.close(code, reason)),
  serializeAttachment: (value) => ws.serializeAttachment(value),
  deserializeAttachment: <T>() => ws.deserializeAttachment() as T | null,
});

const toWeb = (response: HttpServerResponse.HttpServerResponse): Response =>
  response.body._tag === 'Raw' && response.body.body instanceof Response
    ? response.body.body
    : HttpServerResponse.toWeb(response);

const build = (ctx: cf.DurableObjectState) =>
  Effect.gen(function* () {
    const scope = yield* Scope.make();
    const bound = SQLite.bind(vaultTable, {
      database: makeDurableObjectSQLite({ storage: ctx.storage }),
      mode: 'persistent',
    });
    yield* bound.setup;
    const table = yield* Layer.buildWithScope(bound.layer, scope);
    const records = yield* vaultRecords({
      table,
      now: Clock.currentTimeMillis,
      linkFor: () => Effect.sync(() => `${ctx.id.toString()}.${tokenOf()}`),
    });
    const sockets = yield* socketServer(
      VaultApi,
      Layer.mergeAll(
        vaultHandlers(records),
        authAs(
          Effect.gen(function* () {
            const caller = yield* CallerRef;
            return caller === null ? null : principalOf(caller);
          }),
        ),
      ),
      {
        ...fromDurableObjectState(ctx),
        connection: { tag: CallerRef, initial: callerOf, schema: Caller },
        streams: sqliteStreamStore({ storage: ctx.storage }),
      },
    );
    const open = httpServer(OpenApi, openHandlers(records));
    return { sockets, open };
  });

export class AuthorVault extends DurableObject {
  private readonly ready: Promise<Effect.Success<ReturnType<typeof build>>>;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    const state = ctx as unknown as cf.DurableObjectState;
    this.ready = ctx.blockConcurrencyWhile(() =>
      Effect.runPromise(build(state)),
    );
  }

  override async fetch(request: Request): Promise<Response> {
    const { sockets, open } = await this.ready;
    if (new URL(request.url).pathname.startsWith(OPEN_PATH))
      return open(request);
    const response = await Effect.runPromise(
      Effect.provideService(
        sockets.accept,
        HttpServerRequest.HttpServerRequest,
        HttpServerRequest.fromWeb(request),
      ),
    );
    return toWeb(response);
  }

  override async webSocketMessage(
    ws: WebSocket,
    message: string | ArrayBuffer,
  ): Promise<void> {
    const { sockets } = await this.ready;
    await Effect.runPromise(
      sockets.message(wrap(ws as unknown as cf.WebSocket), message),
    );
  }

  override async webSocketClose(
    ws: WebSocket,
    code: number,
    reason: string,
  ): Promise<void> {
    const { sockets } = await this.ready;
    await Effect.runPromise(
      sockets.close(wrap(ws as unknown as cf.WebSocket), code, reason),
    );
  }
}
