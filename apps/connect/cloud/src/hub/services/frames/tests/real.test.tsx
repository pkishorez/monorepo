import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Effect, Fiber, Stream } from 'effect';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Framed } from '../../../actor-device/children/actor-account/children/actor-plugin-tab/view/framed.tsx';
import { Frames } from '../contract/index.ts';
import { framesLayer } from '../real/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const ORIGIN = 'https://todos-plugin.kishore.test';

const AT = { plugin: 'todos', account: 'ada' };

let resized: () => void = () => {};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      targets: Array<Element> = [];
      constructor(told: (entries: ReadonlyArray<object>) => void) {
        resized = () => told(this.targets.map((target) => ({ target })));
      }
      observe(target: Element) {
        this.targets.push(target);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('CSS', { escape: (text: string) => text });
});

afterEach(() => vi.unstubAllGlobals());

const draw = () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <Framed
        url={`${ORIGIN}/`}
        title="Todos"
        at={AT}
        ready={false}
        onLoad={() => {}}
      />,
    ),
  );
  const frame = host.querySelector('iframe')!;
  const post = vi.fn();
  Object.defineProperty(frame, 'contentWindow', {
    value: Object.assign(Object.create(window) as Window, {
      postMessage: post,
    }),
  });
  const say = (data: unknown, origin = ORIGIN) =>
    window.dispatchEvent(
      Object.assign(new Event('message'), {
        data,
        origin,
        source: frame.contentWindow,
      }),
    );
  const sized = (bottom: number) => {
    frame.getBoundingClientRect = () =>
      ({ top: 0, left: 0, right: bottom === 0 ? 0 : 393, bottom }) as DOMRect;
  };
  return {
    post,
    say,
    sized,
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
};

it('hears only the app’s own frame, from its own address', async () => {
  const page = draw();
  const heard = await Effect.gen(function* () {
    const frames = yield* Frames;
    const listening = yield* Effect.forkChild(
      frames.heard(AT).pipe(Stream.take(2), Stream.runCollect),
    );
    yield* Effect.sleep('10 millis');
    page.say({ _tag: 'FrameFailed', why: 'a stranger' }, 'https://evil.test');
    page.say({ _tag: 'FrameOpening' });
    page.say({ _tag: 'NotAMessage' });
    page.say({ _tag: 'FrameDrawn' });
    return yield* Fiber.join(listening);
  }).pipe(Effect.provide(framesLayer), Effect.runPromise);
  expect([...heard]).toEqual([
    { _tag: 'FrameOpening' },
    { _tag: 'FrameDrawn' },
  ]);
  page.done();
});

it('gives a frame its space when it asks and whenever its size changes, and never while it has none', async () => {
  const page = draw();
  await Effect.gen(function* () {
    yield* Frames;
    page.sized(0);
    page.say({ _tag: 'FrameInsetsAsked' });
    expect(page.post).not.toHaveBeenCalled();
    page.sized(700);
    resized();
    expect(page.post).toHaveBeenCalledWith(
      { _tag: 'FrameInsets', top: 0, right: 0, bottom: 0, left: 0 },
      { targetOrigin: ORIGIN, transfer: [] },
    );
  }).pipe(Effect.provide(framesLayer), Effect.runPromise);
  page.done();
});
