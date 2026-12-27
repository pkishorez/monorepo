import { Effect, Layer } from 'effect';
import { HANDSHAKE } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { AppFrames } from '../contract/index.ts';
import { pageLike } from './page.ts';

const ALLOWED = ['autoplay', 'clipboard-write', 'fullscreen']
  .map((feature) => `${feature} *`)
  .join('; ');

const loaded = (frame: HTMLIFrameElement) =>
  Effect.callback<void>((resume) => {
    const done = () => resume(Effect.void);
    frame.addEventListener('load', done, { once: true });
    return Effect.sync(() => frame.removeEventListener('load', done));
  });

const sandboxed = (name: string, into: HTMLElement) =>
  Effect.gen(function* () {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    frame.allow = ALLOWED;
    frame.title = name;
    frame.className = 'size-full border-0';
    frame.srcdoc = pageLike(document.documentElement);
    const arrived = loaded(frame);
    yield* Effect.acquireRelease(
      Effect.sync(() => into.append(frame)),
      () => Effect.sync(() => frame.remove()),
    );
    yield* arrived;
    return frame;
  });

export const sandboxedAppFramesLayer = Layer.succeed(AppFrames)({
  show: ({ name, code }, into, port) =>
    Effect.flatMap(sandboxed(name, into), (frame) =>
      Effect.sync(() =>
        frame.contentWindow?.postMessage({ _tag: HANDSHAKE, code }, '*', [
          port,
        ]),
      ),
    ),
});
