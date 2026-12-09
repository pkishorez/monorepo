import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { openOutbox } from '../../outbox/index.ts';
import { fakeFetch, fakeLocks } from '../../outbox/tests/fakes.ts';
import plugin from '../index.ts';
import { drainForSync } from '../worker.ts';

const url = (id: string) => `https://api.test/${id}`;

/** A service worker global with just what the plugin touches. */
const fakeWorker = (
  replies: Record<string, ReadonlyArray<number | 'network'>> = {},
) => {
  const indexedDB = new IDBFactory();
  const server = fakeFetch(replies);
  const { locks } = fakeLocks();
  const listeners = new Map<string, (event: unknown) => void>();
  const global = {
    indexedDB,
    fetch: server.fetch,
    navigator: { locks, onLine: true },
    addEventListener: (type: string, listener: (event: unknown) => void) =>
      listeners.set(type, listener),
  } as unknown as ServiceWorkerGlobalScope;
  const sync = (tag: string) => {
    const waits: Array<Promise<unknown>> = [];
    listeners.get('sync')?.({
      tag,
      waitUntil: (p: Promise<unknown>) => waits.push(p),
    });
    return waits;
  };
  const page = openOutbox({ indexedDB, fetch: server.fetch, locks });
  return { global, server, page, sync };
};

describe('worker plugin', () => {
  it('is named and listens for sync', () => {
    const { global, sync } = fakeWorker();
    expect(plugin.name).toBe('@kestack/capability-background-sync');
    plugin.start(global);
    expect(sync('other-tag')).toHaveLength(0);
  });

  it('drains the outbox on its sync tag', async () => {
    const { global, server, page, sync } = fakeWorker();
    plugin.start(global);
    await page.enqueue({ id: 'a', url: url('a') });
    await page.enqueue({ id: 'b', url: url('b') });
    const waits = sync('kestack-background-sync');
    expect(waits).toHaveLength(1);
    await expect(waits[0]).resolves.toBeUndefined();
    expect(server.calls.map((call) => call.headers['Idempotency-Key'])).toEqual(
      ['a', 'b'],
    );
    expect((await page.list()).map((job) => job.state)).toEqual([
      'sent',
      'sent',
    ]);
  });

  it('resolves once only failed jobs are left: they are final', async () => {
    const { global, page, sync } = fakeWorker({ [url('a')]: [400] });
    plugin.start(global);
    await page.enqueue({ id: 'a', url: url('a') });
    await expect(sync('kestack-background-sync')[0]).resolves.toBeUndefined();
    expect(await page.get('a')).toMatchObject({ state: 'failed' });
  });
});

describe('drainForSync', () => {
  it('rejects while jobs are pending, so the browser syncs again later', async () => {
    const server = fakeFetch({ [url('a')]: [503] });
    const outbox = openOutbox({
      indexedDB: new IDBFactory(),
      fetch: server.fetch,
    });
    await outbox.enqueue({ id: 'a', url: url('a') });
    await expect(drainForSync(outbox, 0)).rejects.toThrow(
      '1 background sync job(s) still pending',
    );
    expect(await outbox.get('a')).toMatchObject({
      state: 'pending',
      attempts: 1,
    });
  });

  it('waits out short backoffs within its budget', async () => {
    let time = 0;
    const server = fakeFetch({ [url('a')]: [503, 503, 200] });
    const outbox = openOutbox({
      indexedDB: new IDBFactory(),
      fetch: server.fetch,
      now: () => time,
      wait: async (ms) => {
        time += ms;
      },
    });
    await outbox.enqueue({ id: 'a', url: url('a') });
    await expect(drainForSync(outbox, 10_000)).resolves.toBeUndefined();
    expect(await outbox.get('a')).toMatchObject({ state: 'sent', attempts: 3 });
  });
});
