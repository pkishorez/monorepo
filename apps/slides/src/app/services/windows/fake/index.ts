import { Effect, Layer, Queue, Stream } from 'effect';
import { Windows } from '../contract/index.ts';

const CHANNEL = 'slides-fake-windows';

type Note = { readonly stage: 'open' | 'closed' } | { readonly close: true };

const query = (deck: string | null) =>
  deck === null ? '' : `?deck=${encodeURIComponent(deck)}`;

export const fakeWindowsLayer = Layer.sync(Windows)(() => {
  const channel = new BroadcastChannel(CHANNEL);
  const onStage = location.pathname.startsWith('/stage');
  if (onStage) {
    channel.postMessage({ stage: 'open' } satisfies Note);
    window.addEventListener('pagehide', () =>
      channel.postMessage({ stage: 'closed' } satisfies Note),
    );
    channel.addEventListener('message', (event: MessageEvent<Note>) => {
      if ('close' in event.data) window.close();
    });
  }
  return {
    openControl: (deck) =>
      Effect.sync(
        () =>
          void window.open(
            `/control${query(deck)}`,
            'slides-control',
            'popup,width=1280,height=860',
          ),
      ),
    openStage: (deck) =>
      Effect.sync(
        () =>
          void window.open(
            `/stage${query(deck)}`,
            'slides-stage',
            'popup,width=1280,height=720',
          ),
      ),
    closeStage: Effect.sync(() =>
      channel.postMessage({ close: true } satisfies Note),
    ),
    fitStage: (size) =>
      Effect.sync(() => {
        if (!onStage) return;
        window.resizeTo(Math.round(size.width), Math.round(size.height));
      }),
    moveStage: (point) =>
      Effect.sync(() => {
        if (onStage) window.moveTo(point.x, point.y);
      }),
    openLibrary: Effect.sync(() => void window.open('/', 'slides-library')),
    pinStage: () => Effect.void,
    showStage: () => Effect.void,
    describeStage: () => Effect.void,
    stagePicks: Stream.never,
    stageOpen: Stream.callback<boolean>((queue) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          const listening = new BroadcastChannel(CHANNEL);
          listening.onmessage = (event: MessageEvent<Note>) => {
            if ('stage' in event.data)
              Queue.offerUnsafe(queue, event.data.stage === 'open');
          };
          return listening;
        }),
        (listening) => Effect.sync(() => listening.close()),
      ),
    ),
  };
});
