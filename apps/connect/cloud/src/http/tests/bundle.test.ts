import { Schema } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  Bundle,
  pluginBundlePath,
} from '@kestack/connect-cloud-contract/forward';
import {
  answering,
  as,
  cloudAs,
  reportOf,
  runningAll,
  setNow,
  setUp,
  signInWithTodos,
  tunnels,
  type User,
} from '../../testing.js';

beforeAll(setUp);

afterEach(() => {
  setNow(Date.now());
  tunnels.length = 0;
  answering.clear();
});

const HUB = 'https://connect.kishore.test';

const BUNDLE = `${HUB}${pluginBundlePath('todos')}`;

const ask = (
  user: User | null,
  url: string,
  init: { readonly bearer?: boolean; readonly method?: string } = {},
) => {
  const headers = new Headers();
  if (user !== null)
    if (init.bearer === true) headers.set('authorization', user.bearer);
    else headers.set('cookie', user.cookie);
  return cloudAs(user)(
    new Request(new URL(url, HUB), {
      headers,
      ...(init.method === undefined ? {} : { method: init.method }),
    }),
  );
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

const serving = (computer: string, files: Record<string, string>) =>
  answering.set(`${computer}.tunnel.test`, async (request) => {
    const path = new URL(request.url).pathname.replace('/plugins/todos', '');
    tunnels.push({ url: request.url, request });
    return Object.hasOwn(files, path)
      ? new Response(files[path])
      : new Response('Not found', { status: 404 });
  });

describe('a Plugin’s Bundle, as data on the Hub’s origin', () => {
  it('lists the UI files of the newest Computer that runs it, each where its path leads from bundle.json', async () => {
    const ada = await signInWithTodos('ada');
    await readyOn(ada, 'b1', 'f00d');
    serving('b1', {
      '/ui/ui.mjs': 'export default {}',
      '/ui/ui.css': 'body{}',
      '/ui/assets/icon.svg': '<svg/>',
    });
    const answer = await ask(ada, BUNDLE);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    const bundle = Schema.decodeUnknownSync(Bundle)(await answer.json());
    expect(bundle).toMatchObject({
      name: 'todos',
      version: 'f00d',
      entry: 'ui.mjs',
    });
    expect(bundle.files.map(({ path }) => path)).toEqual([
      'ui.mjs',
      'ui.css',
      'assets/icon.svg',
    ]);
    tunnels.length = 0;
    for (const file of bundle.files) {
      const served = await ask(ada, new URL(file.path, BUNDLE).href);
      expect(served.status).toBe(200);
      const bytes = await served.arrayBuffer();
      expect({
        path: file.path,
        size: bytes.byteLength,
        sha256: await sha256(bytes),
      }).toEqual(file);
    }
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://b1.tunnel.test/plugins/todos/ui/ui.mjs',
      'https://b1.tunnel.test/plugins/todos/ui/ui.css',
      'https://b1.tunnel.test/plugins/todos/ui/assets/icon.svg',
    ]);
  });

  it('makes the Computer’s own page the entry when it has one, for a native Shell to open', async () => {
    const ada = await signInWithTodos('ada');
    await readyOn(ada, 'p1', 'beef');
    serving('p1', {
      '/ui/index.html':
        '<!doctype html><script type="module" src="./ui.mjs"></script>',
      '/ui/ui.mjs': 'export default {}',
      '/ui/ui.css': 'body{}',
    });
    const bundle = Schema.decodeUnknownSync(Bundle)(
      await (await ask(ada, BUNDLE, { bearer: true })).json(),
    );
    expect(bundle.entry).toBe('index.html');
    expect(bundle.files.map(({ path }) => path)).toEqual([
      'index.html',
      'ui.mjs',
      'ui.css',
    ]);
  });

  it('takes the Bundle from the next Computer when the newest does not answer', async () => {
    const ada = await signInWithTodos('ada');
    await readyOn(ada, 'down-new', '2.0.0');
    await readyOn(ada, 'old', '1.0.0');
    serving('old', { '/ui/ui.mjs': 'a', '/ui/ui.css': 'b' });
    const bundle = Schema.decodeUnknownSync(Bundle)(
      await (await ask(ada, BUNDLE)).json(),
    );
    expect(bundle.version).toBe('1.0.0');
    expect(bundle.entry).toBe('ui.mjs');
    tunnels.length = 0;
    expect(await (await ask(ada, `${HUB}/p/todos/ui.mjs`)).text()).toBe('a');
    expect(tunnels.at(-1)?.url).toBe(
      'https://old.tunnel.test/plugins/todos/ui/ui.mjs',
    );
  });

  it('names every file the same whichever Computer serves it, so a page kept from one opens whole from another', async () => {
    const ada = await signInWithTodos('ada');
    const files = { '/ui/ui.mjs': 'a', '/ui/ui.css': 'b' };
    await readyOn(ada, 'one', '1.0.0');
    await readyOn(ada, 'two', '1.0.0');
    serving('one', files);
    serving('two', files);
    const first = await (await ask(ada, BUNDLE)).json();
    const [served] = new URL(tunnels.at(-1)!.url).hostname.split('.');
    const other = served === 'one' ? 'two' : 'one';
    answering.set(`${served}.tunnel.test`, async () => {
      throw new Error('no answer');
    });
    tunnels.length = 0;
    expect(await (await ask(ada, BUNDLE)).json()).toEqual(first);
    expect(await (await ask(ada, `${HUB}/p/todos/ui.css`)).text()).toBe('b');
    expect(tunnels.at(-1)?.url).toBe(
      `https://${other}.tunnel.test/plugins/todos/ui/ui.css`,
    );
  });

  it('is refused signed out, 404 for a Plugin not on the list, 503 while none that runs it is online', async () => {
    expect((await ask(null, BUNDLE)).status).toBe(401);
    const ada = await signInWithTodos('ada');
    const none = await ask(ada, BUNDLE);
    expect(none.status).toBe(503);
    expect(await none.json()).toMatchObject({ error: 'NoComputerOnline' });
    const other = await ask(ada, `${HUB}${pluginBundlePath('notes')}`);
    expect(other.status).toBe(404);
    expect(await other.json()).toMatchObject({ error: 'PluginNotFound' });
    await readyOn(ada, 'x1', 'cafe');
    await as(ada, (m) => m.TurnOff({ id: 'x1', plugin: 'todos' }));
    expect((await ask(ada, BUNDLE)).status).toBe(404);
    expect((await ask(ada, BUNDLE, { method: 'POST' })).status).toBe(405);
    expect((await ask(null, `${HUB}/p/todos/ui.mjs`)).status).toBe(401);
    expect((await ask(ada, `${HUB}/p/notes/ui.mjs`)).status).toBe(404);
    const switched = await cloudAs(ada)(
      new Request(BUNDLE, {
        headers: { cookie: ada.cookie, 'expect-user': 'someone-else' },
      }),
    );
    expect(switched.status).toBe(409);
  });

  it('says why when the Computer has no UI to give', async () => {
    const ada = await signInWithTodos('ada');
    await readyOn(ada, 'n1', 'cafe');
    serving('n1', { '/ui/ui.css': 'b' });
    expect((await ask(ada, BUNDLE)).status).toBe(404);
  });
});
