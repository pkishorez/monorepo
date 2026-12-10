import { Effect, Layer, type Scope, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { type Computer, Transports } from '@kestack/connect-plugin/ui';
import { Runtime } from '@kestack/kabuki';
import { fakeAddress } from '../../services/address/fake/index.ts';
import type { Copy } from '../../services/offline/contract/index.ts';
import { fakeOffline } from '../../services/offline/fake/index.ts';
import { Video } from '../index.ts';
import { serverOn } from './world.ts';

const opened = (asked: string | null = null) =>
  Effect.gen(function* () {
    const computers = yield* SubscriptionRef.make<ReadonlyArray<Computer>>([
      { id: 'ada', name: 'Ada-MacBook', online: true },
    ]);
    const ada = yield* serverOn('ada');
    const copies = yield* SubscriptionRef.make<ReadonlyArray<Copy>>([]);
    const address = yield* SubscriptionRef.make(asked);
    const app = yield* Runtime.scoped(Video, {
      layer: Layer.mergeAll(
        Transports.fake({ computers, protocol: () => ada.protocol }),
        fakeOffline(copies),
        fakeAddress(address),
      ),
    });
    return { app, ada, computers, copies, address };
  });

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

const onAda = (app: App) => seen(app).data?.everywhere?.value['ada'] ?? [];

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
          (seen(app).data?.computers?.value ?? []).every(
            ({ online }) => !online,
          ),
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
});
