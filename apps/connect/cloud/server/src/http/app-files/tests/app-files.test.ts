import { describe, expect, it } from 'vitest';
import { freshServices } from '../../../tests/fixture.ts';
import { appFilesHandler } from '../index.ts';

const { answer } = appFilesHandler(freshServices());

const get = (path: string, method = 'GET') =>
  answer(new Request(`https://cloud.test${path}`, { method }));

describe("an App's files", () => {
  it('are served to anyone, to keep for ever', async () => {
    const response = await get('/apps/todos/1.0.0/server.mjs');
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("export const todos = '1.0.0';");
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(response.headers.get('content-type')).toBe('text/javascript');
  });

  it('include the manifest', async () => {
    const response = await get('/apps/todos/1.0.0/app.json');
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(((await response.json()) as { version: string }).version).toBe(
      '1.0.0',
    );
  });

  it('are not found when the App, the version or the file is not there', async () => {
    for (const path of [
      '/apps/notes/1.0.0/server.mjs',
      '/apps/todos/9.9.9/server.mjs',
      '/apps/todos/1.0.0/secret.txt',
      '/apps/todos/1.0.0',
      '/apps/todos/1.0.0/server.mjs/more',
    ])
      expect((await get(path)).status).toBe(404);
  });

  it('can only be read', async () => {
    expect((await get('/apps/todos/1.0.0/server.mjs', 'PUT')).status).toBe(405);
  });
});
