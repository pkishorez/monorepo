import { Effect, Layer, Queue, Schema, Stream, SubscriptionRef } from 'effect';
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
  type HandleNotFound,
  type Inbox,
  Letter,
  type LinkNotFound,
  OPEN_PATH,
  OpenApi,
  PEOPLE_PATH,
  PeopleApi,
  type Places,
  PROFILE_PATH,
  type Profile,
  VAULT_PATH,
  VaultApi,
} from '../../../server/rpc/contract/index.ts';
import { Vault, VaultUnavailable, type Pace } from '../contract/index.ts';

/*
 * The Vault as the browser reaches it: the author's own letters over one
 * socket to the Vault Worker, which opens it on the session cookie; a
 * letter's link and an author's public page by a plain call anyone may make. Every call names the
 * Account it is for in `expect-user`, so a call meant for one Account
 * fails instead of reaching another's letters after a switch. Anything
 * that goes wrong on the way is the Vault being unavailable; a link that
 * names no letter, or a handle no author, is told apart. Where the Worker is comes from the site's
 * `VITE_VAULT_URL`, which Alchemy sets and Vite inlines.
 *
 * Invites and the letters shared with the signed-in person go by plain
 * calls with the session cookie. Their inbox is asked for again every half
 * minute, when the tab comes back into view, after they answer an invite,
 * and a few seconds after a sealed letter's day comes, since only then may
 * its words be sent. An author's invites are sent before the letter is
 * kept, so a letter is never kept twice when inviting fails.
 *
 * Where the people who share their location with them are is asked for
 * every few seconds while People is open and every half minute otherwise,
 * only while the tab is in view, and at once after they answer an invite
 * or change whom they share their own location with. Their own location
 * goes over the socket, to their own Durable Object alone.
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

const isTagged = (error: unknown, tag: string) =>
  typeof error === 'object' &&
  error !== null &&
  '_tag' in error &&
  error._tag === tag;

const openly = (path: string) => httpClient(OpenApi, { url: `${base}${path}` });

const open = (
  link: string,
): Effect.Effect<typeof Envelope.Type, LinkNotFound | VaultUnavailable> =>
  Effect.gen(function* () {
    const rpc = yield* RpcClient.make(OpenApi);
    return yield* rpc.Open({ link });
  }).pipe(
    Effect.scoped,
    Effect.provide(openly(`${OPEN_PATH}/${encodeURIComponent(link)}`)),
    Effect.mapError((error): LinkNotFound | VaultUnavailable =>
      isTagged(error, 'LinkNotFound')
        ? (error as LinkNotFound)
        : unavailable(error),
    ),
  );

const profile = (
  handle: string,
): Effect.Effect<typeof Profile.Type, HandleNotFound | VaultUnavailable> =>
  Effect.gen(function* () {
    const rpc = yield* RpcClient.make(OpenApi);
    return yield* rpc.Profile({ handle });
  }).pipe(
    Effect.scoped,
    Effect.provide(openly(`${PROFILE_PATH}/${encodeURIComponent(handle)}`)),
    Effect.mapError((error): HandleNotFound | VaultUnavailable =>
      isTagged(error, 'HandleNotFound')
        ? (error as HandleNotFound)
        : unavailable(error),
    ),
  );

const REFRESH_EVERY = 30_000;

const SOONEST = 5_000;

const EVERY: Record<Pace, number> = { live: 3_000, calm: 30_000 };

const nextOpeningOf = (inbox: Inbox) =>
  Math.min(
    ...inbox.senders.flatMap(({ letters }) =>
      letters.flatMap((letter) =>
        letter._tag === 'Sealed' ? [letter.opensAt] : [],
      ),
    ),
  );

const shown = () =>
  Stream.merge(
    Stream.fromEventListener(window, 'focus'),
    Stream.fromEventListener(document, 'visibilitychange').pipe(
      Stream.filter(() => document.visibilityState === 'visible'),
    ),
  );

const make = Effect.gen(function* () {
  const rpc = yield* RpcClient.make(VaultApi);
  const connection = yield* RpcConnection;
  const people = yield* RpcClient.make(PeopleApi).pipe(
    Effect.provide(
      yield* Layer.build(
        httpClient(PeopleApi, { url: `${base}${PEOPLE_PATH}` }),
      ),
    ),
  );
  const changed = yield* SubscriptionRef.make(0);

  const changedSince = (seen: number) =>
    SubscriptionRef.changes(changed).pipe(
      Stream.filter((count) => count !== seen),
      Stream.runHead,
    );

  const inbox = (account: string) =>
    Stream.callback<Inbox, VaultUnavailable>((queue) =>
      Effect.forever(
        Effect.gen(function* () {
          const seen = yield* SubscriptionRef.get(changed);
          const now = yield* reached(people.Inbox(undefined, as(account)));
          yield* Queue.offer(queue, now);
          const wait = Math.min(
            REFRESH_EVERY,
            Math.max(SOONEST, nextOpeningOf(now) - Date.now()),
          );
          yield* Effect.raceAll([
            Effect.sleep(wait),
            Stream.runHead(shown()),
            changedSince(seen),
          ]);
        }),
      ),
    );

  const inView = Effect.suspend(() =>
    document.visibilityState === 'visible'
      ? Effect.void
      : Effect.asVoid(Stream.runHead(shown())),
  );

  const places = (account: string, pace: Pace) =>
    Stream.callback<Places, VaultUnavailable>((queue) =>
      Effect.forever(
        Effect.gen(function* () {
          yield* inView;
          const seen = yield* SubscriptionRef.get(changed);
          const now = yield* reached(people.Places(undefined, as(account)));
          yield* Queue.offer(queue, now);
          yield* Effect.raceAll([
            Effect.sleep(EVERY[pace]),
            changedSince(seen),
          ]);
        }),
      ),
    );

  const told = SubscriptionRef.update(changed, (count) => count + 1);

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
    save: ({ account }, draft) =>
      reached(
        Effect.gen(function* () {
          if (draft.recipients.length > 0)
            yield* people.Invite({ emails: draft.recipients }, as(account));
          return yield* wireOf(yield* rpc.Save(draft, as(account)));
        }),
      ),
    remove: (account, id) =>
      reached(Effect.flatMap(rpc.Remove({ id }, as(account)), wireOf)),
    me: ({ account }) => reached(rpc.Me(undefined, as(account))),
    open,
    profile,
    inbox: ({ account }) => inbox(account),
    answer: ({ account }, answer) =>
      reached(Effect.andThen(people.Answer(answer, as(account)), told)),
    share: ({ account }, share) =>
      reached(Effect.andThen(people.Share(share, as(account)), told)),
    places: ({ account }, pace) => places(account, pace),
    move: ({ account }, spot) => reached(rpc.Move(spot, as(account))),
  });
});

/** The Vault over the Vault Worker; it needs the Accounts' `browser` Layer, which signs each call. */
export const vaultLayer = Layer.effect(Vault, make).pipe(
  Layer.provide(socketClient(VaultApi, { url: `${base}${VAULT_PATH}` })),
);
