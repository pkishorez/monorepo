import { Cause, Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { serveAppUi } from '../../../../../rpc/for-app-ui/index.ts';
import { AppFrames } from '../../../../../services/app-frames/contract/index.ts';
import type { OpenAppShape } from './shape.ts';
import { frameElement, shownApp } from './shared/index.ts';

const elementNamed = (name: string) =>
  Effect.callback<HTMLElement>((resume) => {
    const now = document.getElementById(name);
    if (now !== null) return resume(Effect.succeed(now));
    const watch = new MutationObserver(() => {
      const found = document.getElementById(name);
      if (found === null) return;
      watch.disconnect();
      resume(Effect.succeed(found));
    });
    watch.observe(document.body, { childList: true, subtree: true });
    return Effect.sync(() => watch.disconnect());
  });

const channel = Effect.acquireRelease(
  Effect.sync(() => new MessageChannel()),
  ({ port1, port2 }) =>
    Effect.sync(() => {
      port1.close();
      port2.close();
    }),
);

export const showFrame = (self: SelfOf<typeof OpenAppShape>) =>
  Effect.gen(function* () {
    const shown = shownApp(yield* self.get);
    if (shown === null) return;
    const { port1, port2 } = yield* channel;
    yield* serveAppUi(shown, port1);
    const into = yield* elementNamed(frameElement(shown.id));
    yield* (yield* AppFrames).show(shown, into, port2);
    return yield* Effect.never;
  }).pipe(
    Effect.catchCause((cause) =>
      self.send({ _tag: 'FrameFailed', why: Cause.pretty(cause) }),
    ),
  );
