import {
  Effect,
  Exit,
  Layer,
  Option,
  PubSub,
  Queue,
  Schema,
  Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import {
  FrameBoot,
  HostRefused,
  HostRpc,
  type HostState,
  type InstalledPage,
  type SharedLink,
} from '@kestack/connect-protocol/frame';
import { server as portServer } from '@kestack/rpc-toolkit/rpc/message-port';
import { Agents } from '../../agents/contract/index.ts';
import { Cloud } from '../../cloud/contract/index.ts';
import { Pages } from '../../pages/contract/index.ts';
import { Phone } from '../../phone/contract/index.ts';
import { type FrameAt, type FrameEvent, Frames } from '../contract/index.ts';
import { agentHandlers } from './agents.ts';
import { frameOf } from './elements.ts';
import { spaceStream } from './space.ts';

const WAITING_MAX = 256;

const bootOf = Schema.decodeUnknownOption(FrameBoot);

const keyOf = ({ plugin, account }: FrameAt) => `${plugin}/${account}`;

const sameAt = (one: FrameAt, other: FrameAt) =>
  one.plugin === other.plugin && one.account === other.account;

interface Shown {
  readonly installed: InstalledPage | null;
  readonly links: ReadonlyArray<SharedLink>;
}

const NOTHING_SHOWN: Shown = { installed: null, links: [] };

const sameShown = (one: Shown, other: Shown) =>
  JSON.stringify(one) === JSON.stringify(other);

export const framesLayer = Layer.effect(
  Frames,
  Effect.gen(function* () {
    const phone = yield* Phone;
    const pages = yield* Pages;
    const local = yield* pages.local;
    const line = { agents: yield* Agents, cloud: yield* Cloud };
    const shown = yield* SubscriptionRef.make<ReadonlyMap<string, Shown>>(
      new Map(),
    );
    const bus = yield* PubSub.unbounded<{
      readonly at: FrameAt;
      readonly event: FrameEvent;
    }>();
    const scopes = new Map<string, Scope.Closeable>();

    const emit = (at: FrameAt, event: FrameEvent) =>
      PubSub.publish(bus, { at, event });

    const shownAt = (at: FrameAt) =>
      SubscriptionRef.changes(shown).pipe(
        Stream.map((all) => all.get(keyOf(at)) ?? NOTHING_SHOWN),
        Stream.changesWith(sameShown),
      );

    const showing =
      <K extends keyof Shown>(field: K) =>
      (at: FrameAt, values: Stream.Stream<Shown[K]>) => {
        const put = (value: Shown[K]) =>
          SubscriptionRef.update(shown, (all) =>
            new Map(all).set(keyOf(at), {
              ...(all.get(keyOf(at)) ?? NOTHING_SHOWN),
              [field]: value,
            }),
          );
        return Stream.runForEach(values, put).pipe(
          Effect.ensuring(put(NOTHING_SHOWN[field])),
        );
      };

    const closeAll = Effect.forEach(
      Array.from(scopes.values()),
      (scope) => Scope.close(scope, Exit.void),
      { discard: true },
    );

    const mountPort = (
      at: FrameAt,
      frame: HTMLIFrameElement,
      port: MessagePort,
    ) =>
      Effect.gen(function* () {
        const key = keyOf(at);
        const previous = scopes.get(key);
        if (previous !== undefined) {
          scopes.delete(key);
          yield* Scope.close(previous, Exit.void);
        }
        const scope = yield* Scope.make();
        scopes.set(key, scope);
        const page = pages.page(at.plugin);
        const asking = (event: FrameEvent) =>
          local
            ? Effect.asVoid(emit(at, event))
            : Effect.fail(
                new HostRefused({ why: 'This app’s page is not kept here.' }),
              );
        const handlers = HostRpc.toLayer({
          ...agentHandlers(line, at),
          Watch: () =>
            Stream.zipLatestAll(
              spaceStream(frame),
              phone.state(at),
              shownAt(at),
            ).pipe(
              Stream.map(([space, state, now]): HostState => ({
                insets: space.insets,
                screen: space.screen,
                offers: state.offers,
                downloads: state.downloads,
                links: now.links,
                account: at.account,
                ...(local
                  ? {
                      page,
                      calls: 'relay' as const,
                      installed: now.installed,
                    }
                  : {}),
              })),
            ),
          Ready: () => Effect.asVoid(emit(at, { _tag: 'Ready' })),
          SetFills: ({ fills }) =>
            Effect.asVoid(emit(at, { _tag: 'Fills', fills })),
          OpenSettings: ({ place }) =>
            Effect.asVoid(emit(at, { _tag: 'SettingsAsked', place })),
          Feel: ({ touch }) => phone.feel(touch),
          Notify: ({ title, body }) => phone.notify(at, { title, body }),
          Download: (input) => phone.download(at, input),
          ReadDownload: (input) => phone.readDownload(at, input),
          RemoveDownload: ({ id }) => phone.removeDownload(at, id),
          TakeLink: ({ id }) =>
            Effect.gen(function* () {
              const now = (yield* SubscriptionRef.get(shown)).get(keyOf(at));
              if (!(now?.links ?? []).some((link) => link.id === id))
                return yield* new HostRefused({
                  why: 'This link was not given to this app',
                });
              yield* emit(at, { _tag: 'LinkTaken', id });
            }),
          Fetch: (fetched) => pages.relay(at, fetched),
          CheckForUpdate: () => asking({ _tag: 'CheckAsked' }),
          UpdateNow: () => asking({ _tag: 'UpdateAsked' }),
        });
        yield* Layer.buildWithScope(
          portServer(HostRpc, port).pipe(Layer.provide(handlers)),
          scope,
        );
        yield* emit(at, { _tag: 'Connected' });
      });

    if (typeof document !== 'undefined') {
      const incoming = yield* Queue.sliding<MessageEvent>(WAITING_MAX);
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const heard = (event: MessageEvent) => {
            Queue.offerUnsafe(incoming, event);
          };
          addEventListener('message', heard);
          return heard;
        }),
        (heard) =>
          Effect.andThen(
            Effect.sync(() => removeEventListener('message', heard)),
            closeAll,
          ),
      );
      yield* Effect.forkScoped(
        Effect.forever(
          Effect.flatMap(Queue.take(incoming), (event) => {
            const boot = bootOf(event.data);
            if (Option.isNone(boot)) return Effect.void;
            const found = frameOf(event);
            if (found === null) return Effect.void;
            if (boot.value._tag === 'FrameFailed')
              return Effect.asVoid(
                emit(found.at, { _tag: 'Failed', why: boot.value.why }),
              );
            const port = event.ports?.[0];
            if (port === undefined) return Effect.void;
            return mountPort(found.at, found.frame, port);
          }),
        ),
      );
    }

    return Frames.of({
      events: (at) =>
        Stream.fromPubSub(bus).pipe(
          Stream.filter((each) => sameAt(each.at, at)),
          Stream.map(({ event }) => event),
        ),
      showInstalled: showing('installed'),
      showLinks: showing('links'),
    });
  }),
);
