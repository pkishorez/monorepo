import { Effect, Layer, Schema, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { client as httpClient } from '@kestack/rpc-toolkit/rpc/http';
import {
  client as socketClient,
  connection as RpcConnection,
  keepSubscribed,
} from '@kestack/rpc-toolkit/rpc/websocket';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Wire } from '@kestack/std-toolkit/replica';
import {
  type Envelope,
  Letter,
  type LinkNotFound,
  OPEN_PATH,
  OpenApi,
  VAULT_PATH,
  VaultApi,
} from '../../../server/rpc/contract/index.ts';
import { Vault, VaultUnavailable } from '../contract/index.ts';

/*
 * The Vault as the browser reaches it: the author's own letters over one
 * socket to the Vault Worker, which opens it on the session cookie; a
 * letter's link by a plain call anyone may make. Every call names the
 * Account it is for in `expect-user`, so a call meant for one Account
 * fails instead of reaching another's letters after a switch. Anything
 * that goes wrong on the way is the Vault being unavailable; a link that
 * names no letter is told apart. Where the Worker is comes from the site's
 * `VITE_VAULT_URL`, which Alchemy sets and Vite inlines.
 */

const base = import.meta.env.VITE_VAULT_URL ?? '';

/** The header the Durable Object's Guard checks against the socket's author. */
const EXPECT_USER = 'expect-user';

const as = (account: string) => ({ headers: { [EXPECT_USER]: account } });

const toWire = Schema.encodeEffect(Letter.entity);

const wireOf = (letter: Entity<Letter>) =>
  Effect.orDie(toWire(letter)) as Effect.Effect<Wire>;

const fromWire = Schema.decodeUnknownEffect(Letter.entity);

const unavailable = (cause: unknown) =>
  new VaultUnavailable({
    reason:
      typeof cause === 'object' && cause !== null && 'message' in cause
        ? String(cause.message)
        : String(cause),
  });

const reached = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.mapError(effect, unavailable);

const reachedStream = <A, E, R>(stream: Stream.Stream<A, E, R>) =>
  Stream.mapError(stream, unavailable);

const open = (
  link: string,
): Effect.Effect<typeof Envelope.Type, LinkNotFound | VaultUnavailable> =>
  Effect.gen(function* () {
    const rpc = yield* RpcClient.make(OpenApi);
    return yield* rpc.Open({ link });
  }).pipe(
    Effect.scoped,
    Effect.provide(
      httpClient(OpenApi, {
        url: `${base}${OPEN_PATH}/${encodeURIComponent(link)}`,
      }),
    ),
    Effect.mapError((error): LinkNotFound | VaultUnavailable =>
      typeof error === 'object' &&
      error !== null &&
      '_tag' in error &&
      error._tag === 'LinkNotFound'
        ? (error as LinkNotFound)
        : unavailable(error),
    ),
  );

const make = Effect.gen(function* () {
  const rpc = yield* RpcClient.make(VaultApi);
  const connection = yield* RpcConnection;
  return Vault.of({
    letters: (account, after) =>
      reachedStream(
        Stream.unwrap(
          Effect.gen(function* () {
            const cursor = after === null ? null : yield* fromWire(after);
            return keepSubscribed(() =>
              rpc.Letters({ after: cursor }, as(account)),
            ).pipe(Stream.mapEffect((page) => Effect.forEach(page, wireOf)));
          }),
        ).pipe(Stream.provideService(RpcConnection, connection)),
      ),
    pulse: (account) =>
      reachedStream(
        keepSubscribed(() => rpc.Pulse(undefined, as(account))).pipe(
          Stream.provideService(RpcConnection, connection),
        ),
      ),
    save: (account, draft) =>
      reached(Effect.flatMap(rpc.Save(draft, as(account)), wireOf)),
    remove: (account, id) =>
      reached(Effect.flatMap(rpc.Remove({ id }, as(account)), wireOf)),
    checkIn: ({ account }) => reached(rpc.CheckIn(undefined, as(account))),
    setWait: (account, waitDays) =>
      reached(rpc.SetWait({ waitDays }, as(account))),
    open,
  });
});

/** The Vault over the Vault Worker; it needs the Accounts' `browser` Layer, which signs each call. */
export const vaultLayer = Layer.effect(Vault, make).pipe(
  Layer.provide(socketClient(VaultApi, { url: `${base}${VAULT_PATH}` })),
);
