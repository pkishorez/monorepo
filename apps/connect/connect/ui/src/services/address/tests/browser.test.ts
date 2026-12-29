import { Effect, Fiber, Stream } from 'effect';
import type { Scope } from 'effect';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Address } from '../contract/index.ts';
import { browserAddressLayer } from '../real/index.ts';

const HOME = ['/'];
const APP = ['/', '/apps/library'];
const VIDEO = [...APP, '/apps/library/ada/Videos/zoo'];
const CHATS = ['/', '/assistant/ada'];

const addressBar = () => location.pathname + location.search;

const at = (address: string) =>
  Effect.promise(() => vi.waitFor(() => expect(addressBar()).toBe(address)));

const press = (by: 'back' | 'forward' | number) =>
  Effect.promise(
    () =>
      new Promise<void>((done) => {
        addEventListener('popstate', () => setTimeout(done), { once: true });
        if (typeof by === 'number') history.go(by);
        else history[by]();
      }),
  );

const opensAt = (
  address: string,
  uses: (address: {
    readonly service: Address['Service'];
    readonly went: ReadonlyArray<string>;
  }) => Effect.Effect<void, never, Scope.Scope>,
) => {
  history.pushState(null, '', address);
  return Effect.runPromise(
    Effect.gen(function* () {
      const service = yield* Address;
      const went: Array<string> = [];
      yield* service.moves.pipe(
        Stream.runForEach((to) => Effect.sync(() => went.push(to))),
        Effect.forkScoped({ startImmediately: true }),
      );
      yield* Effect.yieldNow;
      yield* uses({ service, went });
    }).pipe(Effect.provide(browserAddressLayer), Effect.scoped),
  );
};

describe('Address, in the browser', () => {
  beforeEach(() => history.pushState(null, '', '/'));

  it('puts what is above a link under it, so Back goes up', () =>
    opensAt('/apps/library/ada/Videos/zoo?kabuki-session=ada', (one) =>
      Effect.gen(function* () {
        expect(yield* one.service.now).toBe('/apps/library/ada/Videos/zoo');
        yield* one.service.show(VIDEO);
        expect(addressBar()).toBe(
          '/apps/library/ada/Videos/zoo?kabuki-session=ada',
        );
        yield* press('back');
        expect(addressBar()).toBe('/apps/library?kabuki-session=ada');
        yield* press('back');
        expect(addressBar()).toBe('/?kabuki-session=ada');
        expect(one.went).toEqual(['/apps/library', '/']);
      }),
    ));

  it('goes Forward again to what Back left', () =>
    opensAt('/', ({ service, went }) =>
      Effect.gen(function* () {
        yield* service.show(HOME);
        yield* service.show(VIDEO);
        yield* press('back');
        yield* service.show(APP);
        yield* press('forward');
        expect(went).toEqual(['/apps/library', '/apps/library/ada/Videos/zoo']);
      }),
    ));

  it('goes Forward again after the page itself went up', () =>
    opensAt('/', ({ service, went }) =>
      Effect.gen(function* () {
        yield* service.show(VIDEO);
        yield* service.show(HOME);
        yield* at('/');
        yield* press('forward');
        yield* press('forward');
        expect(went).toEqual(['/apps/library', '/apps/library/ada/Videos/zoo']);
      }),
    ));

  it('leaves nothing of one tab under another', () =>
    opensAt('/', ({ service, went }) =>
      Effect.gen(function* () {
        yield* service.show(VIDEO);
        yield* service.show(CHATS);
        yield* at('/assistant/ada');
        yield* press('back');
        expect(addressBar()).toBe('/');
        expect(went).toEqual(['/']);
      }),
    ));

  it('shows the last place asked for, however fast they come', () =>
    opensAt('/', ({ service }) =>
      Effect.gen(function* () {
        yield* service.show(VIDEO);
        yield* service.show(CHATS);
        yield* service.show(HOME);
        yield* service.show(APP);
        yield* at('/apps/library');
        yield* press('back');
        expect(addressBar()).toBe('/');
      }),
    ));

  it('gives Back to what is held first, the newest of several, and stays', () =>
    opensAt('/', ({ service, went }) =>
      Effect.gen(function* () {
        yield* service.show(APP);
        const ended: Array<string> = [];
        const holds = (name: string) =>
          service.untilBack.pipe(
            Effect.andThen(Effect.sync(() => ended.push(name))),
            Effect.forkScoped({ startImmediately: true }),
          );
        yield* holds('the drawer');
        yield* holds('the question');
        yield* press('back');
        expect(ended).toEqual(['the question']);
        yield* press('back');
        expect(ended).toEqual(['the question', 'the drawer']);
        expect(addressBar()).toBe('/apps/library');
        expect(went).toEqual([]);
        yield* press('back');
        expect(went).toEqual(['/']);
      }),
    ));

  it('takes no Back for what was let go of', () =>
    opensAt('/', ({ service, went }) =>
      Effect.gen(function* () {
        yield* service.show(APP);
        const drawer = yield* Effect.forkScoped(service.untilBack, {
          startImmediately: true,
        });
        yield* Fiber.interrupt(drawer);
        yield* Effect.promise(() =>
          vi.waitFor(() =>
            expect(history.state.connect).toEqual({ trail: APP, holds: 0 }),
          ),
        );
        yield* press('back');
        expect(went).toEqual(['/']);
      }),
    ));

  it('lets go of everything held once the person jumps past it', () =>
    opensAt('/', ({ service, went }) =>
      Effect.gen(function* () {
        yield* service.show(VIDEO);
        const drawer = yield* Effect.forkScoped(service.untilBack, {
          startImmediately: true,
        });
        yield* press(-3);
        yield* Fiber.join(drawer);
        expect(went).toEqual(['/']);
      }),
    ));

  it('is where it was after a reload, with nothing left of what was held', async () => {
    await opensAt('/', ({ service }) =>
      Effect.gen(function* () {
        yield* service.show(VIDEO);
        history.pushState({ connect: { trail: VIDEO, holds: 1 } }, '');
      }),
    );
    await Effect.runPromise(
      Effect.gen(function* () {
        const service = yield* Address;
        expect(yield* service.now).toBe('/apps/library/ada/Videos/zoo');
        yield* service.show(VIDEO);
        yield* Effect.promise(() =>
          vi.waitFor(() =>
            expect(history.state.connect).toEqual({ trail: VIDEO, holds: 0 }),
          ),
        );
        yield* press('back');
        expect(addressBar()).toBe('/apps/library');
      }).pipe(Effect.provide(browserAddressLayer), Effect.scoped),
    );
  });
});
