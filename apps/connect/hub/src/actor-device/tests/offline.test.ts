import 'fake-indexeddb/auto';
import { Effect, Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { Router } from '@kestack/kabuki/routing';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { describe, expect, it, vi } from 'vitest';
import { world } from '../../fake.ts';
import { listingOf } from '../children/actor-account/logic/shared/index.ts';
import { DeviceView, router } from '../index.ts';

const aPageThatIsNeverRestored = () => {};
vi.stubGlobal('addEventListener', aPageThatIsNeverRestored);
vi.stubGlobal('removeEventListener', aPageThatIsNeverRestored);

const app = Router.view(router, DeviceView);

const ADA = 'ada@kestack.test';

const control = (fake: string, name: string, payload: object) =>
  world.control(fake, name, payload).pipe(Effect.orDie);

const opened = (before: ReadonlyArray<Effect.Effect<'done'>>) =>
  Effect.gen(function* () {
    const context = yield* Layer.build(
      Layer.merge(world.layer, ReplicaMemory.layer()),
    );
    yield* Effect.all(before);
    return yield* Runtime.scoped(app.actor, {
      input: app.startAt!('/'),
      layer: Layer.succeedContext(context),
    } as never);
  });

type Shown = {
  readonly tag: string;
  readonly computers: ReadonlyArray<string>;
  readonly tabs: ReadonlyArray<string>;
  readonly stale: string | null;
};

const shownOf = (runtime: Runtime<any>): Shown | null => {
  const router = runtime.snapshot.root as {
    readonly children?: { readonly page?: unknown };
  };
  const device = router.children?.page as {
    readonly _tag: string;
    readonly children?: { readonly account?: unknown };
  };
  const account = device.children?.account;
  if (device?._tag !== 'SignedIn' || account === undefined) return null;
  const listing = listingOf(account as never);
  return listing._tag === 'Listed'
    ? {
        tag: listing._tag,
        computers: listing.computers.map(({ name }) => name),
        tabs: listing.plugins.map(({ name }) => name),
        stale: listing.stale,
      }
    : { tag: listing._tag, computers: [], tabs: [], stale: null };
};

const until = (
  runtime: Runtime<any>,
  holds: (shown: Shown | null) => boolean,
) =>
  Effect.gen(function* () {
    for (let tries = 0; tries < 300; tries++) {
      const shown = shownOf(runtime);
      if (holds(shown)) return shown;
      yield* Effect.sleep('10 millis');
    }
    return yield* Effect.die(
      `it never held: ${JSON.stringify(shownOf(runtime))}`,
    );
  });

describe('the Hub offline', () => {
  it('shows the accounts, Computers and apps it kept, when reloaded offline', async () => {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const first = yield* opened([
            control('accounts', 'SignInInAnotherTab', { email: ADA, name: '' }),
            control('cloud', 'AddApp', { email: ADA, app: 'todos' }),
            control('cloud', 'ConnectComputer', {
              email: ADA,
              name: 'Ada-MacBook',
              kind: 'mac',
            }),
          ]);
          yield* until(
            first,
            (shown) =>
              shown?.tag === 'Listed' &&
              shown.computers.includes('Ada-MacBook'),
          );
        }),
      ),
    );
    const reloaded = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const second = yield* opened([
            control('network', 'SetOnline', { online: false }),
            control('accounts', 'SetAuthWorker', { authWorker: 'unreachable' }),
          ]);
          return yield* until(second, (shown) => shown?.tag === 'Listed');
        }),
      ),
    );
    expect(reloaded).toEqual({
      tag: 'Listed',
      computers: ['Ada-MacBook'],
      tabs: ['todos'],
      stale: 'This browser is offline.',
    });
  });
});
