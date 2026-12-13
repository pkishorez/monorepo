import { Deferred, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  HostRefused,
  HostRpc,
  type HostState,
  isLocalPage,
  type SharedLink,
} from '@kestack/connect-protocol/frame';
import {
  client as portClient,
  type Port,
} from '@kestack/rpc-toolkit/rpc/message-port';
import { directFetch } from '../../../shared/index.js';
import { Host } from '../contract/index.js';
import { relayFetch } from './relay.js';
import { pageHere, STANDALONE_STATE } from './standalone.js';

const refusedOf = (cause: unknown): HostRefused =>
  cause instanceof HostRefused
    ? cause
    : new HostRefused({
        why: cause instanceof Error ? cause.message : String(cause),
      });

const installVibrate = (feel: () => void) => {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.vibrate === 'function'
  )
    return () => {};
  const previous = Object.getOwnPropertyDescriptor(navigator, 'vibrate');
  Object.defineProperty(navigator, 'vibrate', {
    configurable: true,
    value: () => {
      feel();
      return true;
    },
  });
  return () => {
    if (previous === undefined)
      Reflect.deleteProperty(navigator as unknown as object, 'vibrate');
    else Object.defineProperty(navigator, 'vibrate', previous);
  };
};

const localHere = () =>
  globalThis.location !== undefined && isLocalPage(globalThis.location.href);

export const framedHost = (port: Port): Layer.Layer<Host> =>
  Layer.effect(
    Host,
    Effect.gen(function* () {
      const context = yield* Layer.build(portClient(HostRpc, port));
      const rpc = yield* RpcClient.make(HostRpc).pipe(
        Effect.provideContext(context),
      );
      const first = yield* Deferred.make<HostState>();
      const current = yield* SubscriptionRef.make<HostState | null>(null);

      yield* Effect.forkScoped(
        rpc.Watch().pipe(
          Stream.runForEach((next) =>
            Effect.andThen(
              SubscriptionRef.set(current, next),
              Effect.ignore(Deferred.succeed(first, next)),
            ),
          ),
          Effect.ignore,
          Effect.ensuring(
            Effect.andThen(
              SubscriptionRef.update(current, (now) => now ?? STANDALONE_STATE),
              Deferred.succeed(first, STANDALONE_STATE),
            ),
          ),
        ),
      );

      const firstState = Deferred.await(first);

      const state: Stream.Stream<HostState> = Stream.unwrap(
        Effect.as(
          firstState,
          SubscriptionRef.changes(current).pipe(
            Stream.filter((each): each is HostState => each !== null),
          ),
        ),
      );

      const offers = Effect.map(firstState, (each) => each.offers);

      const local = localHere();

      const relayed = relayFetch((asked) => rpc.Fetch(asked));

      const relays = Effect.map(
        firstState,
        ({ calls }) => local || calls === 'relay',
      );

      const page = Effect.map(firstState, (each) =>
        local ? (each.page ?? null) : (each.page ?? pageHere()),
      );

      const feel = (touch: Parameters<typeof rpc.Feel>[0]['touch']) =>
        Effect.flatMap(offers, (now) =>
          now.feel ? Effect.ignore(rpc.Feel({ touch })) : Effect.void,
        );

      yield* Effect.acquireRelease(
        Effect.sync(() =>
          installVibrate(() => {
            Effect.runFork(feel('tap'));
          }),
        ),
        (restore) => Effect.sync(restore),
      );

      return Host.of({
        framed: true,
        agent: {
          choices: rpc.AgentChoices().pipe(Effect.mapError(refusedOf)),
          chats: rpc.AgentChats().pipe(Effect.mapError(refusedOf)),
          start: (input) =>
            rpc.AgentStart(input).pipe(Stream.mapError(refusedOf)),
          send: (input) =>
            rpc.AgentSend(input).pipe(Stream.mapError(refusedOf)),
          open: (input) =>
            rpc.AgentOpen(input).pipe(Stream.mapError(refusedOf)),
          respond: (input) =>
            rpc.AgentRespond(input).pipe(Effect.mapError(refusedOf)),
          cancel: (input) =>
            rpc.AgentCancel(input).pipe(Effect.mapError(refusedOf)),
          notes: (computer) =>
            rpc.AgentNotes({ computer }).pipe(Effect.mapError(refusedOf)),
        },
        fetch: async (path, init) =>
          (await Effect.runPromise(relays))
            ? relayed(path, init)
            : directFetch(path, init),
        page,
        state,
        offers,
        ready: Effect.ignore(rpc.Ready()),
        setFills: (fills) => Effect.ignore(rpc.SetFills({ fills })),
        openSettings: (place) =>
          rpc.OpenSettings({ place }).pipe(Effect.mapError(refusedOf)),
        feel,
        notify: ({ title, body }) =>
          Effect.flatMap(offers, (now) =>
            now.notify
              ? Effect.ignore(rpc.Notify({ title, body }))
              : Effect.void,
          ),
        links: Stream.suspend(() => {
          const seen = new Set<string>();
          return state.pipe(
            Stream.flatMap(({ links }) =>
              Stream.fromIterable(
                links.filter((link: SharedLink) => !seen.has(link.id)),
              ),
            ),
            Stream.tap((link) => Effect.sync(() => void seen.add(link.id))),
          );
        }),
        takeLink: (id) =>
          Effect.flatMap(offers, (now) =>
            now.links ? Effect.ignore(rpc.TakeLink({ id })) : Effect.void,
          ),
        downloads: state.pipe(Stream.map((each) => each.downloads)),
        download: (input) =>
          rpc.Download(input).pipe(Effect.mapError(refusedOf)),
        readDownload: (input) =>
          rpc.ReadDownload(input).pipe(Effect.mapError(refusedOf)),
        removeDownload: (id) => Effect.ignore(rpc.RemoveDownload({ id })),
        installed: state.pipe(
          Stream.map((each) => each.installed ?? null),
          Stream.changes,
        ),
        checkForUpdate: rpc.CheckForUpdate().pipe(Effect.mapError(refusedOf)),
        updateNow: rpc.UpdateNow().pipe(Effect.mapError(refusedOf)),
      });
    }),
  );
