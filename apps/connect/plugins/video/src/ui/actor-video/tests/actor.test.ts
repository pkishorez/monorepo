import { Effect, Layer, type Scope, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { type Computer, Plugin, Transports } from '@kestack/connect-plugin/ui';
import { Runtime } from '@kestack/kabuki';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { fakeAddress } from '../../services/address/fake/index.ts';
import type { Copy } from '../../services/offline/contract/index.ts';
import { fakeOffline } from '../../services/offline/fake/index.ts';
import { Video, VideoReplica } from '../index.ts';
import { serverOn } from './world.ts';

type Answer = 'answers' | 'waits' | 'fails';

const openedWith = (options: {
  readonly asked?: string | null;
  readonly answer?: () => Answer;
  readonly store?: ReturnType<typeof MemoryStore.make>;
  readonly offline?: boolean;
}) =>
  Effect.gen(function* () {
    const computers = yield* SubscriptionRef.make<ReadonlyArray<Computer>>([
      { id: 'ada', name: 'Ada-MacBook', online: true },
    ]);
    const ada = yield* serverOn('ada');
    const copies = yield* SubscriptionRef.make<ReadonlyArray<Copy>>([]);
    const address = yield* SubscriptionRef.make(options.asked ?? null);
    const protocol = () => {
      const answer = options.answer?.() ?? 'answers';
      return answer === 'answers'
        ? ada.protocol
        : answer === 'waits'
          ? Layer.effectContext(Effect.never)
          : (Layer.effectContext(
              Effect.fail('ada stopped answering'),
            ) as never);
    };
    const app = yield* Runtime.scoped(Video, {
      layer: Layer.mergeAll(
        Plugin.layer({
          replicas: [VideoReplica],
          transport: options.offline
            ? Transports.fake({ session: Stream.never, protocol })
            : Transports.fake({ computers, protocol }),
          ...(options.store === undefined ? {} : { store: options.store }),
        }),
        fakeOffline(copies),
        fakeAddress(address),
      ),
    });
    return { app, ada, computers, copies, address };
  });

const opened = (asked: string | null = null) => openedWith({ asked });

type App = Effect.Success<ReturnType<typeof opened>>['app'];

const seen = (app: App) => app.snapshot.root;

const until = (app: App, holds: () => boolean) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 300; tries++) {
      if (holds()) return;
      yield* Effect.sleep('10 millis');
    }
    throw new Error(`it never held: ${JSON.stringify(seen(app).model)}`);
  });

const onAda = (app: App) => {
  const result = seen(app).data?.videos?.value;
  return result === undefined || result._tag === 'Pending'
    ? []
    : (result.value ?? []);
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const away = (
  computers: SubscriptionRef.SubscriptionRef<ReadonlyArray<Computer>>,
) =>
  SubscriptionRef.set(computers, [
    { id: 'ada', name: 'Ada-MacBook', online: false },
  ]);

describe('Video', () => {
  it('tries a failed video again', () =>
    live(
      Effect.gen(function* () {
        const { app } = yield* opened();
        yield* until(app, () => onAda(app).length === 2);
        app.root.send({ _tag: 'RetryAsked', id: 'trip' });
        yield* until(app, () =>
          onAda(app).some(
            ({ id, state }) => id === 'trip' && state === 'ready',
          ),
        );
      }),
    ));

  it('removes a video from its Computer and from this device', () =>
    live(
      Effect.gen(function* () {
        const { app, copies } = yield* opened();
        yield* until(app, () => onAda(app).length === 2);
        app.root.send({ _tag: 'KeepAsked', id: 'talk' });
        yield* until(app, () =>
          (seen(app).data?.copies?.value ?? []).some(
            ({ state }) => state === 'kept',
          ),
        );
        app.root.send({ _tag: 'Played', id: 'talk' });
        yield* until(app, () => seen(app).model.src === 'blob:fake/ada:talk');
        app.root.send({ _tag: 'Removed', id: 'talk' });
        yield* until(app, () => onAda(app).length === 1);
        expect(seen(app).model.playing).toBeNull();
        expect(yield* SubscriptionRef.get(copies)).toEqual([]);
      }),
    ));

  it('removes the copy kept on this device, and the video stays on its Computer', () =>
    live(
      Effect.gen(function* () {
        const { app } = yield* opened();
        yield* until(app, () => onAda(app).length === 2);
        app.root.send({ _tag: 'KeepAsked', id: 'talk' });
        yield* until(
          app,
          () => (seen(app).data?.copies?.value ?? []).length === 1,
        );
        app.root.send({ _tag: 'CopyRemoved', id: 'talk' });
        yield* until(
          app,
          () => (seen(app).data?.copies?.value ?? []).length === 0,
        );
        expect(onAda(app).map(({ id }) => id)).toEqual(['talk', 'trip']);
      }),
    ));

  it('plays nothing it cannot reach: a video not kept here while its Computer is away', () =>
    live(
      Effect.gen(function* () {
        const { app, computers } = yield* opened();
        yield* until(app, () => onAda(app).length === 2);
        yield* away(computers);
        yield* until(app, () =>
          Plugin.computersOf(
            seen(app).data?.computers?.value ?? { _tag: 'Pending' },
          ).every(({ online }) => !online),
        );
        app.root.send({ _tag: 'Played', id: 'talk' });
        app.root.send({ _tag: 'KeepAsked', id: 'talk' });
        app.root.send({ _tag: 'RetryAsked', id: 'trip' });
        app.root.send({ _tag: 'Removed', id: 'talk' });
        yield* Effect.sleep('50 millis');
        expect(seen(app).model.playing).toBeNull();
        expect(seen(app).data?.copies?.value).toEqual([]);
        expect(onAda(app)).toHaveLength(2);
      }),
    ));

  it('saves the link it was opened with to the Computer shown, then drops it', () =>
    live(
      Effect.gen(function* () {
        const { app, address } = yield* opened('youtu.be/dQw4w9WgXcQ');
        yield* until(
          app,
          () =>
            seen(app).data?.asked?.value !== null && onAda(app).length === 2,
        );
        app.root.send({
          _tag: 'AddDrafted',
          url: 'https://youtu.be/dQw4w9WgXcQ?si=1',
        });
        app.root.send({ _tag: 'AddConfirmed' });
        yield* until(app, () =>
          onAda(app).some(({ url }) => url === 'https://youtu.be/dQw4w9WgXcQ'),
        );
        expect(yield* SubscriptionRef.get(address)).toBeNull();
        expect(seen(app).model.picked).toBe('ada');
      }),
    ));

  it('keeps the link it was opened with when saving it fails', () =>
    live(
      Effect.gen(function* () {
        const { app, address } = yield* opened('not a link');
        yield* until(
          app,
          () =>
            seen(app).data?.asked?.value === 'not a link' &&
            onAda(app).length === 2,
        );
        app.root.send({ _tag: 'AddConfirmed' });
        yield* until(app, () =>
          (seen(app).model.problem ?? '').startsWith('That isn’t'),
        );
        expect(yield* SubscriptionRef.get(address)).toBe('not a link');
      }),
    ));

  it('shows a saved link at once, queued, before its Computer answers', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app } = yield* openedWith({ answer: () => answer });
        yield* until(app, () => onAda(app).length === 2);
        answer = 'waits';
        app.root.send({ _tag: 'Drafted', url: 'vimeo.com/22' });
        app.root.send({ _tag: 'SaveAsked' });
        yield* until(app, () =>
          onAda(app).some(
            ({ url, state, _meta }) =>
              url === 'vimeo.com/22' &&
              state === 'queued' &&
              _meta === undefined,
          ),
        );
      }),
    ));

  it('takes a retry back, and says why, when its Computer fails', () =>
    live(
      Effect.gen(function* () {
        let answer: Answer = 'answers';
        const { app } = yield* openedWith({ answer: () => answer });
        yield* until(app, () => onAda(app).length === 2);
        answer = 'fails';
        app.root.send({ _tag: 'RetryAsked', id: 'trip' });
        yield* until(
          app,
          () =>
            (seen(app).model.problem ?? '').startsWith('Couldn’t reach') &&
            onAda(app).some(
              ({ id, state }) => id === 'trip' && state === 'failed',
            ),
        );
      }),
    ));

  it('shows the videos it kept when opened again offline', () =>
    live(
      Effect.gen(function* () {
        const store = MemoryStore.make();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { app } = yield* openedWith({ store });
            yield* until(app, () => onAda(app).length === 2);
          }),
        );
        const { app } = yield* openedWith({ store, offline: true });
        yield* until(
          app,
          () =>
            seen(app).model.picked === 'ada' &&
            onAda(app)
              .map(({ id }) => id)
              .join() === 'talk,trip',
        );
      }),
    ));
});
