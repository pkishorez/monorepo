import { Effect, Option, Queue, Stream } from 'effect';
import { nativePlugin } from '../plugins/index.ts';

interface AppUrlHandle {
  remove(): Promise<void>;
}

interface AppUrlPlugin {
  getLaunchUrl?: () => Promise<{ readonly url?: string } | undefined>;
  addListener?: (
    eventName: 'appUrlOpen',
    listener: (event: { readonly url?: string }) => void,
  ) => Promise<AppUrlHandle>;
}

export const parseShellPath = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname === 'open') {
      return `${parsed.pathname || '/'}${parsed.search}${parsed.hash}`;
    }
    if (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      typeof window !== 'undefined' &&
      parsed.origin === window.location.origin
    ) {
      return `${parsed.pathname || '/'}${parsed.search}${parsed.hash}`;
    }
    return null;
  } catch {
    return null;
  }
};

export const shellOpens: Stream.Stream<string> = Stream.callback<string>(
  (queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const found = nativePlugin<AppUrlPlugin>('App');
        if (Option.isNone(found)) return undefined;
        const app = found.value;
        let launchSeen: string | null = null;
        const handle = app.addListener?.('appUrlOpen', ({ url }) => {
          if (url === undefined || url === '') return;
          launchSeen = url;
          Queue.offerUnsafe(queue, url);
        });
        void app
          .getLaunchUrl?.()
          .then((result) => {
            const url = result?.url;
            if (url === undefined || url === '' || url === launchSeen) return;
            Queue.offerUnsafe(queue, url);
          })
          .catch(() => undefined);
        return handle;
      }),
      (handle) =>
        Effect.sync(() => {
          void handle?.then((each) => each.remove()).catch(() => undefined);
        }),
    ),
);
