import { Effect, Exit, Fiber, Scope } from 'effect';
import { TestClock } from 'effect/testing';
import type { Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import {
  REDUCE_MOTION_ATTRIBUTE,
  THEME_ATTRIBUTE,
} from '@kestack/web-platform/ui/foundations';
import { AppFrames } from '../contract/index.ts';
import { appFrames } from '../fake/index.ts';
import { CRASHED, DRAWN, sandboxedAppFramesLayer } from '../real/index.ts';

const todos = {
  id: 'todos',
  name: 'Todos',
  code: new Blob(['todos']),
  safeArea: { top: 59, right: 0, bottom: 0, left: 0 },
};

Element.prototype.getAnimations ??= () => [];
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const loads = (into: HTMLElement) =>
  into.querySelector('iframe')?.dispatchEvent(new Event('load'));

const says = (into: HTMLElement, data: { readonly _tag: string }) =>
  dispatchEvent(
    new MessageEvent('message', {
      source: into.querySelector('iframe')?.contentWindow ?? null,
      data,
    }),
  );

const loadsAndDraws = (into: HTMLElement) => {
  loads(into);
  setTimeout(() => says(into, { _tag: DRAWN }));
};

const aTurn = Effect.promise(() => new Promise((done) => setTimeout(done, 0)));

const shownWhileOpen = (
  layer: Layer.Layer<AppFrames>,
  arrives: (into: HTMLElement) => void = () => {},
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const into = document.body.appendChild(document.createElement('div'));
      const scope = yield* Scope.make();
      const { port2 } = new MessageChannel();
      const showing = yield* Effect.forkChild(
        (yield* AppFrames).show(todos, into, port2).pipe(Scope.provide(scope)),
      );
      yield* aTurn;
      arrives(into);
      yield* Fiber.join(showing);
      yield* aTurn;
      const open = into.innerHTML;
      yield* Scope.close(scope, Exit.void);
      yield* aTurn;
      return { open, closed: into.innerHTML };
    }).pipe(Effect.provide(layer)),
  );

const keepsTheContract = (
  layer: Layer.Layer<AppFrames>,
  arrives?: (into: HTMLElement) => void,
) =>
  it('shows the App for as long as it is open, then leaves nothing', async () => {
    const { open, closed } = await shownWhileOpen(layer, arrives);
    expect(open).toContain(todos.name);
    expect(closed).toBe('');
  });

describe('fake', () => {
  keepsTheContract(FakeWorld.make([appFrames]).layer);
});

describe('real', () => {
  keepsTheContract(sandboxedAppFramesLayer, loadsAndDraws);

  it.each([
    [THEME_ATTRIBUTE, 'light', '"fallback":"light"'],
    [REDUCE_MOTION_ATTRIBUTE, 'on', `<html ${REDUCE_MOTION_ATTRIBUTE}="on"`],
  ])('gives the frame the page’s own %s', async (attribute, value, given) => {
    const page = document.documentElement;
    page.setAttribute(attribute, value);
    const { open } = await shownWhileOpen(
      sandboxedAppFramesLayer,
      loadsAndDraws,
    );
    page.removeAttribute(attribute);
    const frame = new DOMParser()
      .parseFromString(open, 'text/html')
      .querySelector('iframe');
    expect(frame?.getAttribute('srcdoc')).toContain(given);
  });

  const NO_MILK = { _tag: CRASHED, why: 'Error: No more milk' };

  const opening = Effect.gen(function* () {
    const into = document.body.appendChild(document.createElement('div'));
    const showing = yield* Effect.forkScoped(
      (yield* AppFrames).show(todos, into, new MessageChannel().port2),
    );
    yield* aTurn;
    loads(into);
    yield* aTurn;
    return { into, showing };
  });

  const inFrames = <A, E>(
    checks: Effect.Effect<A, E, AppFrames | Scope.Scope>,
  ) =>
    Effect.runPromise(
      checks.pipe(
        Effect.scoped,
        Effect.provide([sandboxedAppFramesLayer, TestClock.layer()]),
      ),
    );

  it('says why an App crashed before it drew anything', () =>
    inFrames(
      Effect.gen(function* () {
        const { into, showing } = yield* opening;
        says(into, NO_MILK);
        expect(yield* Effect.flip(Fiber.join(showing))).toMatchObject({
          _tag: 'AppCrashed',
          message: NO_MILK.why,
        });
      }),
    ));

  it('says why an App crashed while it was open', () =>
    inFrames(
      Effect.gen(function* () {
        const { into, showing } = yield* opening;
        says(into, { _tag: DRAWN });
        const { untilCrash } = yield* Fiber.join(showing);
        says(into, NO_MILK);
        expect(yield* Effect.flip(untilCrash)).toMatchObject({
          message: NO_MILK.why,
        });
      }),
    ));

  it('gives up on an App that draws nothing', () =>
    inFrames(
      Effect.gen(function* () {
        const { showing } = yield* opening;
        yield* TestClock.adjust('20 seconds');
        expect(yield* Effect.flip(Fiber.join(showing))).toMatchObject({
          _tag: 'AppNotDrawn',
        });
      }),
    ));

  it('is not done until the App has drawn', async () => {
    const into = document.body.appendChild(document.createElement('div'));
    const done = await Effect.runPromise(
      Effect.gen(function* () {
        const showing = yield* Effect.forkScoped(
          (yield* AppFrames).show(todos, into, new MessageChannel().port2),
        );
        yield* aTurn;
        into.querySelector('iframe')?.dispatchEvent(new Event('load'));
        yield* aTurn;
        return showing.pollUnsafe();
      }).pipe(Effect.scoped, Effect.provide(sandboxedAppFramesLayer)),
    );
    expect(done).toBeUndefined();
  });

  it('gives the frame the color scheme of the blank page it starts as, or Safari paints that page white', async () => {
    const { open } = await shownWhileOpen(
      sandboxedAppFramesLayer,
      loadsAndDraws,
    );
    const frame = new DOMParser()
      .parseFromString(open, 'text/html')
      .querySelector('iframe');
    expect(frame?.classList).toContain('scheme-normal');
  });

  it('shows the App in a frame that may run scripts and nothing more, and takes it away', async () => {
    const { open, closed } = await shownWhileOpen(
      sandboxedAppFramesLayer,
      loadsAndDraws,
    );
    const frame = new DOMParser()
      .parseFromString(open, 'text/html')
      .querySelector('iframe');
    expect(frame?.getAttribute('sandbox')).toBe('allow-scripts allow-forms');
    expect(frame?.getAttribute('title')).toBe('Todos');
    expect(frame?.getAttribute('srcdoc')).toContain('--safe-top:59px');
    expect(frame?.classList).not.toContain('opacity-0');
    expect(closed).toBe('');
  });
});
