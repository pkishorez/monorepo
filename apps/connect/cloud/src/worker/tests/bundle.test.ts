import { Schema } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  Bundle,
  BUNDLE_PATH,
  UI_VERSION_HEADER,
} from '@kestack/connect-protocol/forward';
import {
  cloudAs,
  reportOf,
  runningAll,
  setNow,
  setUp,
  signInWithTodos,
  tunnels,
  type User,
} from './world.js';

beforeAll(setUp);

afterEach(() => {
  setNow(Date.now());
  tunnels.length = 0;
});

const DOOR = 'https://todos-plugin.kishore.test';

const ask = (user: User | null, url: string) => {
  const headers = new Headers();
  if (user !== null) headers.set('cookie', user.cookie);
  return cloudAs(user)(new Request(new URL(url, DOOR), { headers }));
};

const sha256 = async (bytes: ArrayBuffer) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('');

const readyOn = async (user: User, computer: string, version: string) =>
  runningAll(user, (m) =>
    m.Report(
      reportOf(computer, { versions: { todos: version }, ready: ['todos'] }),
    ),
  );

describe('the bundle a door gives the phone', () => {
  it('lists the native page, the code and the assets of the Version it serves, each where its relative path leads', async () => {
    const ada = await signInWithTodos('ada');
    await readyOn(ada, 'b1', 'f00d');
    const answer = await ask(ada, BUNDLE_PATH);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    const bundle = Schema.decodeUnknownSync(Bundle)(await answer.json());
    expect(bundle).toMatchObject({
      name: 'todos',
      version: 'f00d',
      entry: 'index.html',
    });
    expect(bundle.files.map(({ path }) => path)).toEqual([
      'index.html',
      'ui.mjs',
      'ui.css',
      'ui/assets/icon.svg',
    ]);
    expect(tunnels.map(({ url }) => url).toSorted()).toEqual([
      'https://b1.tunnel.test/plugins/todos/ui/assets/icon.svg',
      'https://b1.tunnel.test/plugins/todos/ui/ui.css',
      'https://b1.tunnel.test/plugins/todos/ui/ui.mjs',
    ]);
    for (const file of bundle.files) {
      const served = await ask(
        ada,
        new URL(file.path, `${DOOR}${BUNDLE_PATH}`).href,
      );
      expect(served.status).toBe(200);
      const bytes = await served.arrayBuffer();
      expect({
        path: file.path,
        size: bytes.byteLength,
        sha256: await sha256(bytes),
      }).toEqual(file);
    }
  });

  it('gives a native page that runs the code beside it, with no worker, no cache and no blob', async () => {
    const ada = await signInWithTodos('ada');
    await readyOn(ada, 'n1', 'beef');
    const page = await ask(ada, '/connect/index.html');
    expect(page.status).toBe(200);
    expect(page.headers.get('content-type')).toContain('text/html');
    expect(page.headers.get(UI_VERSION_HEADER)).toBe('beef');
    const html = await page.text();

    expect(html).toContain('["capacitor://localhost","https://localhost"]');
    expect(html).toContain("_tag: 'FrameConnect'");
    expect(html).toContain('data-connect-ui');
    for (const gone of [
      'serviceWorker',
      'caches',
      'createObjectURL',
      '/ui/sw.js',
    ])
      expect(html).not.toContain(gone);
  });

  it('changes the stylesheet, preload and import URLs when a phone updates an open Plugin', async () => {
    const ada = await signInWithTodos('ada');
    for (const version of ['local-a1', 'local-b2']) {
      await readyOn(ada, 'update1', version);
      const page = await ask(ada, '/connect/index.html');
      const html = await page.text();
      const script = './ui.mjs?connect-version=' + version;
      const style = './ui.css?connect-version=' + version;
      expect(html).toContain(`<link rel="stylesheet" href="${style}">`);
      expect(html).toContain(`<link rel="modulepreload" href="${script}">`);
      expect(html).toContain(`await import("${script}")`);
    }
  });

  it('asks the signed out to sign in, and answers 503 while no Computer that runs it is online', async () => {
    expect((await ask(null, BUNDLE_PATH)).status).toBe(401);
    expect((await ask(null, '/connect/ui.mjs')).status).toBe(401);
    const ada = await signInWithTodos('ada');
    const none = await ask(ada, BUNDLE_PATH);
    expect(none.status).toBe(503);
    expect(await none.json()).toMatchObject({ error: 'NoComputerOnline' });
  });

  it('serves nothing else under the native page', async () => {
    const ada = await signInWithTodos('ada');
    await readyOn(ada, 'x1', 'cafe');
    expect((await ask(ada, '/connect/ui/assets/')).status).toBe(404);
    expect((await ask(ada, '/connect/server.mjs')).status).toBe(404);
  });
});
