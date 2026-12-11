import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { Job } from '../../../../contract/index.ts';
import { openOutbox, OutboxError } from '../outbox.ts';
import { fakeChannels, fakeClock, fakeFetch, fakeLocks } from './fakes.ts';

const url = (id: string) => `https://api.test/${id}`;

const setup = (
  replies: Record<string, ReadonlyArray<number | 'network'>> = {},
) => {
  const server = fakeFetch(replies);
  const { now, wait, clock } = fakeClock();
  const indexedDB = new IDBFactory();
  const outbox = openOutbox({ indexedDB, fetch: server.fetch, now, wait });
  return { outbox, server, clock, indexedDB, now, wait };
};

describe('enqueue', () => {
  it('stores a pending job with defaults', async () => {
    const { outbox } = setup();
    const job = await outbox.enqueue({ id: 'a', url: url('a'), body: '{}' });
    expect(job).toMatchObject({
      id: 'a',
      method: 'POST',
      headers: {},
      body: '{}',
      state: 'pending',
      attempts: 0,
      status: null,
      sentAt: null,
    });
    expect(job).not.toHaveProperty('nextAt');
    expect(await outbox.get('a')).toEqual(job);
  });

  it('refuses the same id twice with Exists', async () => {
    const { outbox } = setup();
    await outbox.enqueue({ id: 'a', url: url('a') });
    const error = await outbox
      .enqueue({ id: 'a', url: url('b') })
      .catch((e) => e);
    expect(error).toBeInstanceOf(OutboxError);
    expect(error.code).toBe('Exists');
    expect(await outbox.list()).toHaveLength(1);
  });

  it('refuses a relative URL or an unknown method with Failed', async () => {
    const { outbox } = setup();
    await expect(outbox.enqueue({ id: 'a', url: '/a' })).rejects.toMatchObject({
      code: 'Failed',
    });
    await expect(
      outbox.enqueue({ id: 'b', url: url('b'), method: 'GET' as never }),
    ).rejects.toMatchObject({ code: 'Failed' });
  });
});

describe('drain', () => {
  it('sends with the Idempotency-Key header and keeps the sent job', async () => {
    const { outbox, server, clock } = setup();
    await outbox.enqueue({
      id: 'a',
      url: url('a'),
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{"n":1}',
    });
    expect(await outbox.drain()).toEqual({ count: 0, nextAt: null });
    expect(server.calls).toEqual([
      {
        url: url('a'),
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': 'a' },
        body: '{"n":1}',
      },
    ]);
    expect(await outbox.get('a')).toMatchObject({
      state: 'sent',
      attempts: 1,
      status: 200,
      sentAt: clock.time,
    });
  });

  it('retries 503, 503, 200 and ends sent after 3 attempts', async () => {
    const { outbox, server } = setup({ [url('a')]: [503, 503, 200] });
    await outbox.enqueue({ id: 'a', url: url('a') });
    expect(await outbox.drainUntilIdle(60_000)).toEqual({
      count: 0,
      nextAt: null,
    });
    expect(server.calls).toHaveLength(3);
    expect(await outbox.get('a')).toMatchObject({
      state: 'sent',
      attempts: 3,
      status: 200,
    });
  });

  it('waits out the backoff before trying again', async () => {
    const { outbox, server, clock } = setup({ [url('a')]: [503, 200] });
    await outbox.enqueue({ id: 'a', url: url('a') });
    const left = await outbox.drain();
    expect(left).toEqual({ count: 1, nextAt: clock.time + 1_000 });
    await outbox.drain();
    expect(server.calls).toHaveLength(1);
    clock.time += 1_000;
    await outbox.drain();
    expect(server.calls).toHaveLength(2);
    expect(await outbox.get('a')).toMatchObject({ state: 'sent', attempts: 2 });
  });

  it('fails a 400 at once and still sends the jobs after it', async () => {
    const { outbox, server } = setup({ [url('bad')]: [400] });
    await outbox.enqueue({ id: 'bad', url: url('bad') });
    await outbox.enqueue({ id: 'good', url: url('good') });
    await outbox.drain();
    expect(await outbox.get('bad')).toMatchObject({
      state: 'failed',
      attempts: 1,
      status: 400,
    });
    expect(await outbox.get('good')).toMatchObject({ state: 'sent' });
    expect(server.calls.map((call) => call.url)).toEqual([
      url('bad'),
      url('good'),
    ]);
  });

  it('marks a job failed after 10 attempts', async () => {
    const { outbox, server } = setup({ [url('a')]: [500] });
    await outbox.enqueue({ id: 'a', url: url('a') });
    expect(await outbox.drainUntilIdle(60 * 60_000)).toEqual({
      count: 0,
      nextAt: null,
    });
    expect(server.calls).toHaveLength(10);
    expect(await outbox.get('a')).toMatchObject({
      state: 'failed',
      attempts: 10,
      status: 500,
      error: 'HTTP 500',
    });
  });

  it('sends oldest first, and a retrying job does not hold back the rest', async () => {
    const { outbox, server } = setup({ [url('b')]: ['network', 200] });
    for (const id of ['a', 'b', 'c', 'd'])
      await outbox.enqueue({ id, url: url(id) });
    await outbox.drain();
    expect(server.calls.map((call) => call.url)).toEqual(
      ['a', 'b', 'c', 'd'].map(url),
    );
    expect((await outbox.list()).map((job) => job.state)).toEqual([
      'sent',
      'pending',
      'sent',
      'sent',
    ]);
  });

  it('flush sends pending jobs before their backoff ends', async () => {
    const { outbox, server } = setup({ [url('a')]: [503, 200] });
    await outbox.enqueue({ id: 'a', url: url('a') });
    await outbox.drain();
    await outbox.drain({ all: true });
    expect(server.calls).toHaveLength(2);
    expect(await outbox.get('a')).toMatchObject({ state: 'sent' });
  });

  it('sends nothing and spends no attempts while offline, then sends once online', async () => {
    const server = fakeFetch({});
    let online = false;
    const outbox = openOutbox({
      indexedDB: new IDBFactory(),
      fetch: server.fetch,
      online: () => online,
    });
    await outbox.enqueue({ id: 'a', url: url('a') });
    expect(await outbox.drainUntilIdle(60_000)).toMatchObject({ count: 1 });
    expect(server.calls).toHaveLength(0);
    expect(await outbox.get('a')).toMatchObject({
      state: 'pending',
      attempts: 0,
    });
    online = true;
    await outbox.drain();
    expect(await outbox.get('a')).toMatchObject({ state: 'sent', attempts: 1 });
  });

  it('counts a request that never answers as a network error', async () => {
    const outbox = openOutbox({
      indexedDB: new IDBFactory(),
      fetch: (_input, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () =>
            reject(new Error('aborted')),
          ),
        ),
      timeout: 10,
    });
    await outbox.enqueue({ id: 'a', url: url('a') });
    await outbox.drain();
    expect(await outbox.get('a')).toMatchObject({
      state: 'pending',
      attempts: 1,
      error: 'aborted',
    });
  });

  it('does not bring back a job removed while it was being sent', async () => {
    const { outbox, server } = setup();
    await outbox.enqueue({ id: 'a', url: url('a') });
    const release = server.hold();
    const drained = outbox.drain();
    await expect.poll(() => server.calls.length).toBe(1);
    await outbox.remove('a');
    release();
    await drained;
    expect(await outbox.get('a')).toBeNull();
  });
});

describe('crash recovery', () => {
  it('sends a job left in sending by a reload', async () => {
    const server = fakeFetch({});
    const indexedDB = new IDBFactory();
    const before = openOutbox({ indexedDB, fetch: server.fetch });
    await before.enqueue({ id: 'a', url: url('a') });
    // The page dies mid-send: the job is `sending` and its request never finishes.
    const release = server.hold();
    void before.drain();
    await expect
      .poll(async () => (await before.get('a'))?.state)
      .toBe('sending');

    const after = openOutbox({ indexedDB, fetch: fakeFetch({}).fetch });
    const seen: Array<string> = [];
    after.subscribe((job) => seen.push(job.state));
    await after.drain();
    expect(seen).toEqual(['pending', 'sending', 'sent']);
    expect(await after.get('a')).toMatchObject({ state: 'sent', attempts: 1 });
    release();
  });
});

describe('page and worker together', () => {
  it('never send the same job twice when both drain at once', async () => {
    const indexedDB = new IDBFactory();
    const { locks, state } = fakeLocks();
    const channel = fakeChannels();
    const server = fakeFetch({});
    const page = openOutbox({ indexedDB, fetch: server.fetch, locks, channel });
    const worker = openOutbox({
      indexedDB,
      fetch: server.fetch,
      locks,
      channel,
    });
    for (const id of ['a', 'b', 'c']) await page.enqueue({ id, url: url(id) });

    await Promise.all([
      page.drain(),
      worker.drain(),
      page.drain(),
      worker.drain(),
    ]);

    expect(server.calls.map((call) => call.url).sort()).toEqual(
      ['a', 'b', 'c'].map(url),
    );
    expect(state.most).toBe(1);
  });

  it('hear each other through the channel', async () => {
    const indexedDB = new IDBFactory();
    const channel = fakeChannels();
    const page = openOutbox({ indexedDB, fetch: fakeFetch({}).fetch, channel });
    const worker = openOutbox({
      indexedDB,
      fetch: fakeFetch({}).fetch,
      channel,
    });
    const heard: Array<Job> = [];
    page.subscribe((job) => heard.push(job));
    await page.enqueue({ id: 'a', url: url('a') });
    await worker.drain();
    await expect
      .poll(() => heard.map((job) => job.state))
      .toEqual(['pending', 'sending', 'sent']);
  });
});
