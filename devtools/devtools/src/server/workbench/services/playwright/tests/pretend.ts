import { Deferred, Effect, Layer, Stream } from 'effect';
import type { BrowserAct } from '../../../rpc/workbench/contract/index.js';
import { Playwright } from '../contract/index.js';
import type { OpenAsked } from '../contract/index.js';

export interface Pretended {
  readonly asked: OpenAsked;
  readonly acts: Array<BrowserAct>;
  readonly crash: Effect.Effect<void>;
  readonly moved: Effect.Effect<void>;
  readonly logged: Effect.Effect<void>;
  isOpen: boolean;
}

export const pretendPlaywright = () => {
  const opened: Array<Pretended> = [];
  const layer = Layer.succeed(Playwright)({
    isDownloaded: () => Effect.succeed(true),
    download: (kind) => Effect.succeed(`/${kind}`),
    open: (asked) =>
      Effect.gen(function* () {
        const over = yield* Deferred.make<void>();
        const moved = yield* Deferred.make<void>();
        const logged = yield* Deferred.make<void>();
        const one: Pretended = {
          asked,
          acts: [],
          crash: Effect.asVoid(Deferred.succeed(over, undefined)),
          moved: Deferred.await(moved),
          logged: Deferred.await(logged),
          isOpen: true,
        };
        yield* Effect.acquireRelease(
          Effect.sync(() => opened.push(one)),
          () =>
            Effect.sync(() => {
              one.isOpen = false;
            }),
        );
        return {
          addresses: Stream.concat(
            Stream.make(asked.url, 'https://web/orders'),
            Stream.drain(Stream.fromEffect(Deferred.succeed(moved, undefined))),
          ),
          lines: Stream.concat(
            Stream.make('[page] https://web/orders', '[error] No stock'),
            Stream.drain(
              Stream.fromEffect(Deferred.succeed(logged, undefined)),
            ),
          ),
          pictures: Stream.concat(
            Stream.make(new TextEncoder().encode('one')),
            Stream.never,
          ),
          act: (acts) => Effect.sync(() => void one.acts.push(...acts)),
          screenshot: ({ isPhone }) =>
            Effect.succeed(
              new TextEncoder().encode(isPhone ? 'phone' : 'desktop'),
            ),
          run: (code) => Effect.succeed(`ran ${code}`),
          at: {
            engine: 'chromium',
            endpoint: 'ws://127.0.0.1:9',
            window: 'one',
          },
          inspector: Effect.succeed('http://127.0.0.1:9/inspector'),
          ended: Deferred.await(over),
        };
      }),
  });
  return { layer, opened };
};
