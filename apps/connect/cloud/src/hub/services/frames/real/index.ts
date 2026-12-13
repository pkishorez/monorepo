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
} from '@kestack/connect-protocol/frame';
import { server as portServer } from '@kestack/rpc-toolkit/rpc/message-port';
import { Agents } from '../../agents/contract/index.ts';
import { Cloud } from '../../cloud/contract/index.ts';
import { type Kept, Pages } from '../../pages/contract/index.ts';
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

interface Asked {
  readonly newer: string | null;
  readonly busy: InstalledPage['busy'];
  readonly failed: string | null;
}

const NOTHING_ASKED: Asked = { newer: null, busy: null, failed: null };

const installedOf = (kept: Kept | null, asked: Asked): InstalledPage | null =>
  kept === null
    ? null
    : {
        version: kept.version,
        installedAt: kept.installedAt,
        newer: asked.newer === kept.version ? null : asked.newer,
        busy: asked.busy,
        failed: asked.failed,
      };

export const framesLayer = Layer.effect(
  Frames,
  Effect.gen(function* () {
    const phone = yield* Phone;
    const pages = yield* Pages;
    const local = yield* pages.local;
    const line = {
      agents: yield* Agents,
      cloud: yield* Cloud,
      targets: new Map<string, string>(),
    };
    const bus = yield* PubSub.unbounded<{
      readonly at: FrameAt;
      readonly event: FrameEvent;
    }>();
    const scopes = new Map<string, Scope.Closeable>();

    const emit = (at: FrameAt, event: FrameEvent) =>
      PubSub.publish(bus, { at, event });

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
        const asked = yield* SubscriptionRef.make(NOTHING_ASKED);
        const page = pages.page(at.plugin);
        const ask = <A, E>(
          busy: NonNullable<Asked['busy']>,
          work: Effect.Effect<A, E>,
          done: (value: A) => Asked,
          whyOf: (error: E) => string,
        ) =>
          Effect.gen(function* () {
            if ((yield* SubscriptionRef.get(asked)).busy !== null)
              return yield* new HostRefused({ why: 'It is busy already.' });
            yield* SubscriptionRef.update(asked, (now) => ({
              ...now,
              busy,
              failed: null,
            }));
            const exit = yield* Effect.exit(work);
            if (Exit.isSuccess(exit)) {
              yield* SubscriptionRef.set(asked, done(exit.value));
              return exit.value;
            }
            const failure = Exit.findErrorOption(exit);
            const why = Option.isSome(failure)
              ? whyOf(failure.value)
              : 'It stopped.';
            yield* SubscriptionRef.update(asked, (now) => ({
              ...now,
              busy: null,
              failed: why,
            }));
            return yield* new HostRefused({ why });
          });
        const handlers = HostRpc.toLayer({
          ...agentHandlers(line, at),
          Watch: () =>
            Stream.zipLatestAll(
              spaceStream(frame),
              phone.state(at),
              local ? pages.kept(at.plugin) : Stream.make(null),
              SubscriptionRef.changes(asked),
            ).pipe(
              Stream.map(([space, state, kept, now]): HostState => ({
                insets: space.insets,
                screen: space.screen,
                offers: state.offers,
                downloads: state.downloads,
                links: state.links,
                account: at.account,
                ...(local
                  ? {
                      page,
                      calls: 'relay' as const,
                      installed: installedOf(kept, now),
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
          TakeLink: ({ id }) => phone.takeLink(at, id),
          Fetch: (fetched) => pages.relay(at, fetched),
          CheckForUpdate: () =>
            ask(
              'checking',
              pages.check(at),
              (newer) => ({ ...NOTHING_ASKED, newer }),
              ({ why }) => why,
            ).pipe(Effect.asVoid),
          UpdateNow: () =>
            ask(
              'updating',
              pages.update(at),
              () => NOTHING_ASKED,
              ({ why }) => why,
            ).pipe(
              Effect.flatMap(({ url }) => emit(at, { _tag: 'Updated', url })),
              Effect.asVoid,
            ),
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
    });
  }),
);
