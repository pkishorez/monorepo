import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import type { Job } from '../../../contract/index.ts';
import { fakeFetch } from '../outbox/tests/fakes.ts';
import type { PageEnv, Registration } from '../browser.ts';
import { BackgroundSyncWeb } from '../page.ts';

const url = (id: string) => `https://api.test/${id}`;

const fakePage = (
  options: {
    readonly registration?: Registration;
    readonly indexedDB?: IDBFactory;
    readonly replies?: Record<string, ReadonlyArray<number | 'network'>>;
  } = {},
) => {
  const server = fakeFetch(options.replies ?? {});
  const wakers: Array<() => void> = [];
  const tags: Array<string> = [];
  let online = true;
  let checks = 0;
  const registration = options.registration;
  const env: PageEnv = {
    indexedDB: options.indexedDB ?? new IDBFactory(),
    fetch: server.fetch,
    online: () => {
      checks += 1;
      return online;
    },
    watch: (listener) => wakers.push(listener),
    registration: async () => registration,
  };
  return {
    env,
    server,
    tags,
    wake: () => wakers.forEach((wake) => wake()),
    goOffline: () => (online = false),
    goOnline: () => (online = true),
    checks: () => checks,
  };
};

const withSync = (tags: Array<string>): Registration => ({
  sync: {
    register: async (tag) => {
      tags.push(tag);
    },
  },
});

describe('without SyncManager', () => {
  it('has no background support', async () => {
    const plugin = new BackgroundSyncWeb(fakePage().env);
    expect(await plugin.support()).toEqual({ background: false });
  });

  it('sends right after enqueue and reports each change', async () => {
    const { env, server } = fakePage();
    const plugin = new BackgroundSyncWeb(env);
    const changes: Array<Job> = [];
    await plugin.addListener('change', (job: Job) => changes.push(job));
    const job = await plugin.enqueue({ id: 'a', url: url('a'), body: 'x' });
    expect(job.state).toBe('pending');
    await expect
      .poll(() => changes.map((change) => change.state))
      .toEqual(['pending', 'sending', 'sent']);
    expect(server.calls).toHaveLength(1);
    expect((await plugin.get({ id: 'a' })).job).toMatchObject({
      state: 'sent',
    });
    expect((await plugin.list()).jobs).toHaveLength(1);
  });

  it('sends what an earlier page left, on load', async () => {
    const indexedDB = new IDBFactory();
    const first = fakePage({ indexedDB });
    first.goOffline();
    await new BackgroundSyncWeb(first.env).enqueue({ id: 'a', url: url('a') });

    const second = fakePage({ indexedDB });
    const plugin = new BackgroundSyncWeb(second.env);
    await expect
      .poll(async () => (await plugin.get({ id: 'a' })).job?.state)
      .toBe('sent');
  });

  it('holds jobs while offline and sends them when the network is back', async () => {
    const page = fakePage();
    page.goOffline();
    const plugin = new BackgroundSyncWeb(page.env);
    await plugin.enqueue({ id: 'a', url: url('a') });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(page.server.calls).toHaveLength(0);
    page.goOnline();
    page.wake();
    await expect
      .poll(async () => (await plugin.get({ id: 'a' })).job?.state)
      .toBe('sent');
    expect((await plugin.get({ id: 'a' })).job?.attempts).toBe(1);
  });

  it('sets no retry timer while offline, so it does not spin', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const page = fakePage();
      page.goOffline();
      const plugin = new BackgroundSyncWeb(page.env);
      await plugin.enqueue({ id: 'a', url: url('a') });
      await plugin.flush();
      const settled = page.checks();
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(page.checks()).toBe(settled);
      expect(page.server.calls).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('flush tries a job before its backoff ends', async () => {
    const page = fakePage({ replies: { [url('a')]: [503, 200] } });
    const plugin = new BackgroundSyncWeb(page.env);
    await plugin.enqueue({ id: 'a', url: url('a') });
    await expect
      .poll(async () => (await plugin.get({ id: 'a' })).job?.attempts)
      .toBe(1);
    await plugin.flush();
    expect((await plugin.get({ id: 'a' })).job).toMatchObject({
      state: 'sent',
      attempts: 2,
    });
  });

  it('remove forgets a job', async () => {
    const page = fakePage();
    page.goOffline();
    const plugin = new BackgroundSyncWeb(page.env);
    await plugin.enqueue({ id: 'a', url: url('a') });
    await plugin.remove({ id: 'a' });
    expect((await plugin.get({ id: 'a' })).job).toBeNull();
  });
});

describe('with SyncManager', () => {
  it('has background support', async () => {
    const tags: Array<string> = [];
    const plugin = new BackgroundSyncWeb(
      fakePage({ registration: withSync(tags) }).env,
    );
    expect(await plugin.support()).toEqual({ background: true });
  });

  it('registers a sync for the worker and, while open, sends once itself', async () => {
    const tags: Array<string> = [];
    const page = fakePage({ registration: withSync(tags) });
    const plugin = new BackgroundSyncWeb(page.env);
    await plugin.enqueue({ id: 'a', url: url('a') });
    expect(tags).toContain('kestack-background-sync');
    await expect
      .poll(async () => (await plugin.get({ id: 'a' })).job?.state)
      .toBe('sent');
    expect(page.server.calls).toHaveLength(1);
  });

  it('has no background support where the browser refuses a sync, as Electron does', async () => {
    const plugin = new BackgroundSyncWeb(
      fakePage({
        registration: {
          sync: {
            register: () =>
              Promise.reject(new Error('Background Sync is disabled.')),
          },
        },
      }).env,
    );
    expect(await plugin.support()).toEqual({ background: false });
  });

  it('sends itself when the sync registration is refused', async () => {
    const page = fakePage({
      registration: {
        sync: {
          register: () => Promise.reject(new Error('NotAllowedError')),
        },
      },
    });
    const plugin = new BackgroundSyncWeb(page.env);
    await plugin.enqueue({ id: 'a', url: url('a') });
    await expect
      .poll(async () => (await plugin.get({ id: 'a' })).job?.state)
      .toBe('sent');
  });
});
