import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { fileKey, releaseBuilt } from '@kestack/connect-releases';
import { app, built, freshCloud, SITE } from '../../../tests/fixture.ts';
import { downloads } from '../index.ts';

const BUILT = built('1', app('todos'));
const { release, hash } = await Effect.runPromise(releaseBuilt(BUILT));
const TODOS = fileKey(release.apps[0]!.server);

const cloud = freshCloud();
await cloud.offer(BUILT);
const { answer } = downloads(cloud.services);

const get = (path: string, method = 'GET') =>
  answer(new Request(`${SITE}/releases/${path}`, { method }));

describe('released files', () => {
  it('are served to anyone, to keep for ever', async () => {
    const response = await get(TODOS);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('todos 1, on a computer');
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(response.headers.get('content-type')).toBe('text/javascript');
  });

  it('are named by a release, which is named by the latest', async () => {
    const latest = await get('latest.json');
    expect(latest.headers.get('cache-control')).toBe('no-cache');
    expect(await latest.json()).toEqual({ release: hash });
    const named = await get(`releases/${hash}.json`);
    expect(named.headers.get('content-type')).toBe('application/json');
    expect(await named.json()).toEqual(release);
  });

  it('say when they were released', async () => {
    const { headers } = await get(TODOS, 'HEAD');
    expect(Date.parse(headers.get('last-modified') ?? '')).toBeGreaterThan(
      Date.now() - 60_000,
    );
  });

  it('are nothing else the bucket holds', async () => {
    await cloud.bucket.put('releases.json', '{}', {
      httpMetadata: { contentType: 'application/json' },
    });
    for (const path of [
      'releases.json',
      fileKey('0'.repeat(64)),
      'files/todos.mjs',
      '../latest.json',
      '',
    ])
      expect((await get(path)).status).toBe(404);
  });

  it('can only be read', async () => {
    expect((await get(TODOS, 'PUT')).status).toBe(405);
  });
});
