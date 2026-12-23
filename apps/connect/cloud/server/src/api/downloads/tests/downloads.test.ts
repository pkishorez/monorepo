import { describe, expect, it } from 'vitest';
import { appUiPath } from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
import { app, connect, freshCloud, SITE } from '../../../tests/fixture.ts';
import { connectKey } from '../../../services/releases/bucket/index.ts';
import { downloads } from '../index.ts';

const cloud = freshCloud();
await cloud.publish({
  connect: connect('1.0.0'),
  apps: [app('todos', '1.0.0')],
});
const { answer } = downloads(cloud.services);

const get = (path: string, method = 'GET') =>
  answer(new Request(`${SITE}/releases/${path}`, { method }));

describe('released files', () => {
  it('are served to anyone, to keep for ever', async () => {
    const response = await get('apps/todos/1.0.0/server.mjs');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('todos 1.0.0, on a computer');
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(response.headers.get('content-type')).toBe('text/javascript');
    const connectFile = await get(connectKey(connect('1.0.0').release));
    expect(await connectFile.text()).toBe('Connect 1.0.0');
    const manifest = await get('apps/todos/1.0.0/app.json');
    expect(manifest.headers.get('content-type')).toBe('application/json');
  });

  it('hold the UI of an App where the Cloud UI looks for it', async () => {
    const response = await answer(
      new Request(`${SITE}${appUiPath('todos', '1.0.0')}`),
    );
    expect(await response.text()).toBe('todos 1.0.0, in the UI');
  });

  it('are only the ones the list names', async () => {
    for (const path of [
      'releases.json',
      'connect/9.9.9/connect-server.mjs',
      'apps/todos/9.9.9/server.mjs',
      'apps/todos/1.0.0/secret.txt',
      'apps/todos/1.0.0',
      '',
    ])
      expect((await get(path)).status).toBe(404);
  });

  it('can only be read', async () => {
    expect((await get('apps/todos/1.0.0/server.mjs', 'PUT')).status).toBe(405);
  });
});
