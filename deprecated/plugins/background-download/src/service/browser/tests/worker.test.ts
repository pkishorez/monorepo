import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { vi } from 'vitest';
import { type Entry, openStore, PING, type Store } from '../store/index.ts';
import worker from '../background/index.ts';
import {
  FakeBackgroundFetch,
  FakeWorkerGlobal,
  installBrowser,
} from './fakes.ts';

const entry = (id: string): Entry => ({
  id,
  url: `https://files.test/${id}`,
  title: `File ${id}`,
  state: 'running',
  received: 0,
  total: null,
  error: null,
  headers: {},
  mode: 'background',
  createdAt: Date.now(),
});

let global: FakeWorkerGlobal;
let fetches: FakeBackgroundFetch;
let store: Store;
let caches: ReturnType<typeof installBrowser>['caches'];

beforeEach(async () => {
  ({ caches } = installBrowser());
  global = new FakeWorkerGlobal();
  worker.start(global as never);
  fetches = new FakeBackgroundFetch(global);
  store = openStore();
  await store.create(entry('a'));
  await fetches.fetch('a', [new Request('https://files.test/a')]);
});

afterEach(() => {
  store.close();
  vi.unstubAllGlobals();
});

describe('worker plugin', () => {
  it('stores the body in the cache and marks the download done on success', async () => {
    await fetches.succeed(
      'a',
      new Response('hello', {
        headers: { 'content-length': '5', 'content-type': 'text/plain' },
      }),
    );
    expect(await store.get('a')).toMatchObject({
      state: 'done',
      received: 5,
      total: 5,
      error: null,
    });
    expect(await caches.text('a')).toBe('hello');
  });

  it('marks an HTTP error status failed and stores nothing', async () => {
    await fetches.succeed(
      'a',
      new Response('missing', { status: 404, statusText: 'Not Found' }),
    );
    expect(await store.get('a')).toMatchObject({
      state: 'failed',
      error: 'HTTP 404 Not Found',
    });
    expect(await caches.text('a')).toBeUndefined();
  });

  it('marks a failed fetch failed with the reason', async () => {
    await fetches.fail('a', 'fetch-error');
    expect(await store.get('a')).toMatchObject({
      state: 'failed',
      error: 'The network failed during the download.',
    });
  });

  it('reads the status of a bad-status failure', async () => {
    await fetches.fail('a', 'bad-status', new Response('', { status: 503 }));
    expect(await store.get('a')).toMatchObject({
      state: 'failed',
      error: 'HTTP 503',
    });
  });

  it('marks an aborted fetch cancelled', async () => {
    await fetches.registrations.get('a')!.abort();
    expect(await store.get('a')).toMatchObject({ state: 'cancelled' });
  });

  it('never brings back a removed download', async () => {
    await store.forget('a');
    await fetches.succeed('a', new Response('late'));
    expect(await store.get('a')).toBeUndefined();
    expect(await caches.text('a')).toBeUndefined();
  });

  it('leaves a finished download as it is', async () => {
    await store.change('a', (current) => ({ ...current, state: 'cancelled' }));
    await fetches.fail('a', 'fetch-error');
    expect(await store.get('a')).toMatchObject({
      state: 'cancelled',
      error: null,
    });
  });

  it('announces changes to the pages', async () => {
    const heard: unknown[] = [];
    const page = openStore();
    page.listen((message) => heard.push(message));
    await fetches.succeed('a', new Response('hi'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(heard).toContainEqual({
      type: 'change',
      download: expect.objectContaining({ id: 'a', state: 'done' }),
    });
    page.close();
  });

  it('focuses an open window on click, or opens one', async () => {
    await global.dispatch('backgroundfetchclick', {
      registration: { id: 'a' },
    });
    expect(global.opened).toEqual(['https://app.test/']);
    global.windows = 1;
    await global.dispatch('backgroundfetchclick', {
      registration: { id: 'a' },
    });
    expect(global.focused).toEqual([0]);
  });

  it('answers the page ping', async () => {
    const channel = new MessageChannel();
    const answer = new Promise((resolve) => {
      channel.port1.onmessage = (event) => resolve(event.data);
    });
    await global.dispatch('message', {
      data: { type: PING },
      ports: [channel.port2],
    });
    expect(await answer).toEqual({ type: PING });
    channel.port1.close();
  });
});
