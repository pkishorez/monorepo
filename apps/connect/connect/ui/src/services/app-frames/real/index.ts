import { Effect, Layer } from 'effect';
import { HANDSHAKE } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { AppFrames } from '../contract/index.ts';
import type { Frame } from '../contract/index.ts';
import { DRAWN, pageLike } from './page.ts';

const ALLOWED = ['autoplay', 'clipboard-write', 'fullscreen']
  .map((feature) => `${feature} *`)
  .join('; ');

const UNSEEN = 'opacity-0';

const loaded = (frame: HTMLIFrameElement) =>
  Effect.callback<void>((resume) => {
    const done = () => resume(Effect.void);
    frame.addEventListener('load', done, { once: true });
    return Effect.sync(() => frame.removeEventListener('load', done));
  });

const drawn = (frame: HTMLIFrameElement) =>
  Effect.callback<void>((resume) => {
    const listener = ({ source, data }: MessageEvent) => {
      if (source !== frame.contentWindow || data?._tag !== DRAWN) return;
      removeEventListener('message', listener);
      resume(Effect.void);
    };
    addEventListener('message', listener);
    return Effect.sync(() => removeEventListener('message', listener));
  });

const fadedIn = (frame: HTMLIFrameElement) =>
  Effect.promise(() => {
    frame.classList.remove(UNSEEN);
    return Promise.allSettled(
      frame.getAnimations().map(({ finished }) => finished),
    );
  });

const sandboxed = (
  { name, safeArea }: Pick<Frame, 'name' | 'safeArea'>,
  into: HTMLElement,
) =>
  Effect.gen(function* () {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.allow = ALLOWED;
    frame.title = name;
    frame.className = `size-full border-0 scheme-normal transition-opacity duration-200 ease-out ${UNSEEN}`;
    frame.srcdoc = pageLike(document.documentElement, safeArea);
    const arrived = loaded(frame);
    yield* Effect.acquireRelease(
      Effect.sync(() => into.append(frame)),
      () => Effect.sync(() => frame.remove()),
    );
    yield* arrived;
    return frame;
  });

export const sandboxedAppFramesLayer = Layer.succeed(AppFrames)({
  show: ({ name, code, safeArea }, into, port) =>
    Effect.gen(function* () {
      const frame = yield* sandboxed({ name, safeArea }, into);
      frame.contentWindow?.postMessage({ _tag: HANDSHAKE, code }, '*', [port]);
      yield* drawn(frame);
      yield* fadedIn(frame);
    }),
});

export { DRAWN };
