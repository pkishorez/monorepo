import { Effect, Layer, Queue, Stream } from 'effect';
import {
  HELLO,
  isHello,
  type Theme,
} from '@kestack/connect-plugin/sandbox-api';
import { type Opened, Sandboxes, type Seen } from '../contract/index.ts';

const seenNow = (): Seen => {
  const root = document.documentElement;
  const theme: Theme = root.style.colorScheme === 'light' ? 'light' : 'dark';
  return { theme, palette: root.getAttribute('data-ui-theme') ?? theme };
};

const opened = (token: string) =>
  Stream.callback<Opened>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const heard = (event: MessageEvent) => {
          if (!isHello(event.data) || event.data.token !== token) return;
          const source = event.source;
          if (source === null || !('postMessage' in source)) return;
          const host = new MessageChannel();
          const api = new MessageChannel();
          (source as Window).postMessage({ type: HELLO, token }, '*', [
            host.port2,
            api.port2,
          ]);
          Queue.offerUnsafe(queue, { host: host.port1, api: api.port1 });
        };
        window.addEventListener('message', heard);
        return heard;
      }),
      (heard) =>
        Effect.sync(() => window.removeEventListener('message', heard)),
    ),
  );

const theme = Stream.callback<Seen>((queue) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      Queue.offerUnsafe(queue, seenNow());
      const watcher = new MutationObserver(() =>
        Queue.offerUnsafe(queue, seenNow()),
      );
      watcher.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['style', 'class', 'data-ui-theme'],
      });
      return watcher;
    }),
    (watcher) => Effect.sync(() => watcher.disconnect()),
  ),
).pipe(
  Stream.changesWith((a, b) => a.theme === b.theme && a.palette === b.palette),
);

const token = Effect.sync(() =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join(''),
);

const copy = (text: string) =>
  Effect.promise(() => navigator.clipboard.writeText(text)).pipe(
    Effect.catchCause(() => Effect.void),
  );

const open = (url: string) =>
  Effect.sync(() => {
    if (/^https?:\/\//.test(url))
      window.open(url, '_blank', 'noopener,noreferrer');
  });

export const sandboxesLayer = Layer.succeed(
  Sandboxes,
  Sandboxes.of({ token, opened, theme, copy, open }),
);
