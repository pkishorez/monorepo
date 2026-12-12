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
} from 'effect';
import {
  FrameBoot,
  HostRefused,
  HostRpc,
  type HostState,
} from '@kestack/connect-protocol/frame';
import { server as portServer } from '@kestack/rpc-toolkit/rpc/message-port';
import { Phone } from '../../phone/contract/index.ts';
import { type FrameAt, type FrameEvent, Frames } from '../contract/index.ts';
import { frameOf } from './elements.ts';
import { insetsStream } from './space.ts';

const WAITING_MAX = 256;

const bootOf = Schema.decodeUnknownOption(FrameBoot);

const keyOf = ({ plugin, account }: FrameAt) => `${plugin}/${account}`;

const sameAt = (one: FrameAt, other: FrameAt) =>
  one.plugin === other.plugin && one.account === other.account;

export const framesLayer = Layer.effect(
  Frames,
  Effect.gen(function* () {
    const phone = yield* Phone;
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
        const handlers = HostRpc.toLayer({
          Watch: () =>
            Stream.zipLatestAll(insetsStream(frame), phone.state(at)).pipe(
              Stream.map(([insets, state]): HostState => ({
                insets,
                offers: state.offers,
                downloads: state.downloads,
                links: state.links,
              })),
            ),
          Ready: () => Effect.asVoid(emit(at, { _tag: 'Ready' })),
          SetFills: ({ fills }) =>
            Effect.asVoid(emit(at, { _tag: 'Fills', fills })),
          Feel: ({ touch }) => phone.feel(touch),
          Notify: ({ title, body }) => phone.notify(at, { title, body }),
          Download: (input) => phone.download(at, input),
          ReadDownload: (input) => phone.readDownload(at, input),
          RemoveDownload: ({ id }) => phone.removeDownload(at, id),
          TakeLink: ({ id }) => phone.takeLink(at, id),
          Fetch: () =>
            Stream.fail(
              new HostRefused({ why: 'This Hub does not relay calls.' }),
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
