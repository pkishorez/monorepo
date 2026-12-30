import { describe, expect, it } from 'vitest';
import {
  BuildId,
  precacheCacheName,
  resolvePwaConfig,
  type WorkerBuildInfo,
  workerConfigOf,
} from '../../../build/index.ts';
import {
  makeFakeGlobal,
  ORIGIN,
  settle,
  text,
} from '../../tests/fake-global.ts';
import { startServiceWorker } from '../../worker.ts';

const CACHE = 'web-platform:pwa:reset';
const KEY = '/__kabuki/reset';
const BUILD = BuildId.make('b2');

const build = (reset?: number): WorkerBuildInfo => ({
  buildId: BUILD,
  builtAt: '2026-12-20T10:00:00.000Z',
  precache: [{ url: '/_shell.html', revision: 's1', bytes: 1 }],
  config: workerConfigOf(
    resolvePwaConfig({
      name: 'App',
      ...(reset === undefined ? {} : { reset }),
    }),
  ),
});

const device = ({
  onDevice,
  ran,
  reset,
}: {
  readonly onDevice: number | null;
  readonly ran: boolean;
  readonly reset?: number;
}) => {
  const fake = makeFakeGlobal({ active: ran });
  fake.setNetwork(() => new Response(`content="${BUILD}"`));
  if (onDevice !== null) fake.caches.seed(CACHE, { [KEY]: String(onDevice) });
  startServiceWorker(fake.global, build(reset));
  return fake;
};

const opened = (fake: ReturnType<typeof device>) =>
  text(fake.fetchEvent('/chats', { mode: 'navigate' }));

const kept = async (fake: ReturnType<typeof device>) =>
  (await (await fake.caches.open(CACHE)).match(`${ORIGIN}${KEY}`))?.text();

describe('the reset number', () => {
  it('starts a device afresh only when it is behind', async () => {
    const rows = [
      { onDevice: null, ran: true, reset: 1, afresh: true },
      { onDevice: 1, ran: true, reset: 2, afresh: true },
      { onDevice: 1, ran: false, reset: 2, afresh: true },
      { onDevice: 2, ran: true, reset: 2, afresh: false },
      { onDevice: 3, ran: true, reset: 2, afresh: false },
      { onDevice: null, ran: false, reset: 1, afresh: false },
      { onDevice: null, ran: true, reset: 0, afresh: false },
      { onDevice: null, ran: true, afresh: false },
    ];
    for (const { afresh, ...row } of rows) {
      const fake = device(row);
      fake.caches.seed(precacheCacheName(BUILD), { '/_shell.html': 'shell' });
      await settle(fake.dispatch('activate'));
      expect(
        {
          reopened: fake.reopened,
          startsAfresh: (await opened(fake)).includes('Starting afresh'),
        },
        JSON.stringify(row),
      ).toEqual({
        reopened: afresh ? [`${ORIGIN}/chats`] : [],
        startsAfresh: afresh,
      });
    }
  });

  it('takes over a device that is behind at once, and even when its files cannot be saved', async () => {
    const fake = device({ onDevice: null, ran: true, reset: 1 });
    fake.setNetwork(() => Promise.reject(new TypeError('storage is full')));
    const install = fake.dispatch('install');
    await Promise.all(install.lifetimes);
    expect(fake.calls.skipWaiting).toBe(1);
    expect(fake.requests).toEqual([]);
  });

  it('waits as any update does on a device that is not behind', async () => {
    const fake = device({ onDevice: 1, ran: true, reset: 1 });
    await Promise.all(fake.dispatch('install').lifetimes);
    expect(fake.calls.skipWaiting).toBe(0);
  });

  it('is kept by a first visit, so the next version does not start it afresh', async () => {
    const fake = device({ onDevice: null, ran: false, reset: 1 });
    await Promise.all(fake.dispatch('install').lifetimes);
    expect(await kept(fake)).toBe('1');
  });
});
