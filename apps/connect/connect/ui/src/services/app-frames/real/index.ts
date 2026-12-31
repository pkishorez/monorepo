import { Deferred, Effect, Layer } from 'effect';
import { HANDSHAKE } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { AppCrashed, AppFrames, AppNotDrawn } from '../contract/index.ts';
import type { Frame } from '../contract/index.ts';
import { CRASHED, DRAWN, pageLike } from './page.ts';

const PATIENCE = '20 seconds';

const ALLOWED = ['autoplay', 'clipboard-write', 'fullscreen']
  .map((feature) => `${feature} *`)
  .join('; ');

const loaded = (frame: HTMLIFrameElement) =>
  Effect.callback<void>((resume) => {
    const done = () => resume(Effect.void);
    frame.addEventListener('load', done, { once: true });
    return Effect.sync(() => frame.removeEventListener('load', done));
  });

const heardFrom = (frame: HTMLIFrameElement) =>
  Effect.gen(function* () {
    const drawn = yield* Deferred.make<void>();
    const crashed = yield* Deferred.make<never, AppCrashed>();
    const listener = ({ source, data }: MessageEvent) => {
      if (source !== frame.contentWindow) return;
      if (data?._tag === DRAWN) Deferred.doneUnsafe(drawn, Effect.void);
      if (data?._tag === CRASHED)
        Deferred.doneUnsafe(
          crashed,
          Effect.fail(new AppCrashed({ message: String(data.why) })),
        );
    };
    yield* Effect.acquireRelease(
      Effect.sync(() => addEventListener('message', listener)),
      () => Effect.sync(() => removeEventListener('message', listener)),
    );
    return {
      drawn: Deferred.await(drawn),
      untilCrash: Deferred.await(crashed),
    };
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
    frame.className = 'size-full border-0 scheme-normal';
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
      const { drawn, untilCrash } = yield* heardFrom(frame);
      frame.contentWindow?.postMessage({ _tag: HANDSHAKE, code }, '*', [port]);
      yield* Effect.raceFirst(drawn, untilCrash).pipe(
        Effect.timeoutOrElse({
          duration: PATIENCE,
          orElse: () =>
            Effect.fail(
              new AppNotDrawn({ message: `It showed nothing in ${PATIENCE}` }),
            ),
        }),
      );
      return { untilCrash };
    }),
});

export { CRASHED, DRAWN };
