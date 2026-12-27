import { holdLock, OpfsFiles } from '@kestack/opfs-files';
import type { Page } from './in-page.ts';
import { recordsIn } from './records.ts';

const waitToRetry = (tries: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const isOffline = navigator.onLine === false;
    const timer = isOffline
      ? undefined
      : setTimeout(() => done(), 1000 * 2 ** (tries - 1));
    const done = () => {
      clearTimeout(timer);
      removeEventListener('online', done);
      signal.removeEventListener('abort', done);
      resolve();
    };
    addEventListener('online', done);
    signal.addEventListener('abort', done);
  });

export const thisPage = (): Page => ({
  files: OpfsFiles.available() ? OpfsFiles.open(['kestack-downloads']) : null,
  records: recordsIn(localStorage, new BroadcastChannel('kestack.downloads')),
  get: (...asked) => fetch(...asked),
  lock: holdLock,
  waitToRetry,
  keepForGood: () => {
    void navigator.storage.persist?.().catch(() => false);
  },
  urls: URL,
  now: () => Date.now(),
});
