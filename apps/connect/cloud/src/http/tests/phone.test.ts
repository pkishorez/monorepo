import { Schema } from 'effect';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  Bundle,
  pluginBundlePath,
  pluginComputerPath,
  pluginLinkPath,
} from '@kestack/connect-cloud-contract/forward';
import { HUB_PATH } from '@kestack/connect-cloud-contract/hub';
import {
  HUB_BUNDLE_PATH,
  HUB_ORIGINS_ON_PHONE,
} from '@kestack/connect-plugin-contract/shared';
import {
  answering,
  callOn,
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

const [IOS, ANDROID] = HUB_ORIGINS_ON_PHONE;

const at = (computer: string) =>
  `${HUB}${pluginComputerPath('todos', computer, '/rpc')}`;

const ask = (
  url: string,
  init: RequestInit & {
    readonly origin?: string;
    readonly cookie?: User;
    readonly bearer?: User;
  } = {},
) => {
  const { origin, cookie, bearer, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (cookie !== undefined) headers.set('cookie', cookie.cookie);
  if (bearer !== undefined) headers.set('authorization', bearer.bearer);
  if (origin !== undefined) headers.set('origin', origin);
  return cloudAs(cookie ?? bearer ?? null)(
    new Request(url, { ...rest, headers }),
  );
};

const sha256 = async (bytes: ArrayBuffer) =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('');

describe('a Plugin’s routes, asked by the Hub on the phone', () => {
  it('answers a preflight from a phone Hub origin, and no other', async () => {
    const asked = (origin: string) =>
      ask(at('p1'), {
        method: 'OPTIONS',
        origin,
        headers: {
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'authorization, content-type',
        },
      });
    const answer = await asked(IOS);
    expect(answer.status).toBe(204);
    expect(answer.headers.get('access-control-allow-origin')).toBe(IOS);
    expect(answer.headers.get('access-control-allow-headers')).toBe(
      'authorization, content-type',
    );
    expect(answer.headers.get('access-control-allow-credentials')).toBeNull();
    expect(
      (await asked('https://elsewhere.test')).headers.get(
        'access-control-allow-origin',
      ),
    ).toBeNull();
  });

  it('forwards a relayed call that carries the Device bearer, and tells the phone it may read the answer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('p1')));
    const answer = await ask(at('p1'), {
      method: 'POST',
      origin: ANDROID,
      bearer: ada,
      body: '{"call":1}\n',
    });
    expect(answer.status).toBe(200);
    expect(await answer.text()).toBe('from p1.tunnel.test');
    expect(answer.headers.get('access-control-allow-origin')).toBe(ANDROID);
    expect(answer.headers.get('access-control-expose-headers')).toBe('*');
    expect(tunnels[0]!.request.headers.get('authorization')).toBeNull();
  });

  it('never takes a cookie from a phone origin, only the bearer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('p2')));
    const answer = await ask(at('p2'), {
      method: 'POST',
      origin: IOS,
      cookie: ada,
      body: '',
    });
    expect(answer.status).toBe(401);
    expect(tunnels).toEqual([]);
  });

  it('still refuses a call to a Computer from any other origin', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('p3')));
    const answer = await ask(at('p3'), {
      method: 'POST',
      origin: 'https://elsewhere.kishore.test',
      bearer: ada,
      body: '',
    });
    expect(answer.status).toBe(403);
  });

  it('gives a Bundle and a file link for the bearer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) =>
      m.Report(
        reportOf('p4', { versions: { todos: 'beef' }, ready: ['todos'] }),
      ),
    );
    answering.set('p4.tunnel.test', async () => new Response('code'));
    const bundle = await ask(`${HUB}${pluginBundlePath('todos')}`, {
      bearer: ada,
    });
    expect(bundle.status).toBe(200);
    expect(Schema.decodeUnknownSync(Bundle)(await bundle.json()).version).toBe(
      'beef',
    );
    const link = await ask(`${HUB}${pluginLinkPath('todos')}`, {
      method: 'POST',
      origin: IOS,
      bearer: ada,
      body: JSON.stringify({ computer: 'p4', path: 'a.txt' }),
    });
    expect(link.status).toBe(200);
    expect(link.headers.get('access-control-allow-origin')).toBe(IOS);
  });
});

describe("the Hub's own calls from the phone", () => {
  it("lists the Computers through the Hub's API with CORS for a phone origin", async () => {
    const ada = await signInWithTodos('ada');
    const preflight = await ask(`${HUB}${HUB_PATH}`, {
      method: 'OPTIONS',
      origin: IOS,
      headers: { 'access-control-request-headers': 'authorization' },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('access-control-allow-origin')).toBe(IOS);
    const listed = await callOn(cloudAs(ada), (m) => m.List(), {
      origin: IOS,
    });
    expect(listed).toEqual([]);
  });

  it('follows a Computer on its live line for a phone origin with the bearer', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('p5')));
    const answer = await ask(`${HUB}/rpc/live/p5`, {
      method: 'POST',
      origin: IOS,
      bearer: ada,
    });
    expect(answer.status).toBe(200);
    expect(answer.headers.get('access-control-allow-origin')).toBe(IOS);
    expect(
      (
        await ask(`${HUB}/rpc/live/p5`, {
          method: 'POST',
          origin: IOS,
          cookie: ada,
        })
      ).status,
    ).toBe(401);
  });
});

const BUILT = [
  { path: 'assets/hub.js', text: 'console.log(1)' },
  { path: 'icon-192.png', text: 'png' },
];

const hubFiles = {
  files: await Promise.all(
    BUILT.map(async ({ path, text }) => ({
      path,
      sha256: await sha256(new TextEncoder().encode(text).buffer),
      size: text.length,
    })),
  ),
  file: async (path: string) => {
    const found = BUILT.find((each) => each.path === path);
    return found === undefined ? null : new Response(found.text);
  },
};

describe("the Hub's own bundle", () => {
  const shellHtml = '<!doctype html><title>Connect</title>';
  const shellAsked: Array<string> = [];
  const hub = async (request: Request) => {
    shellAsked.push(new URL(request.url).pathname);
    return new Response(shellHtml);
  };
  const serve = (path: string, origin?: string) =>
    cloudAs(null, { hub: hubFiles })(
      new Request(`${HUB}${path}`, {
        headers: origin === undefined ? {} : { origin },
      }),
      hub,
    );

  it('lists the App Shell as index.html and every built file, each served where its path leads', async () => {
    const answer = await serve(HUB_BUNDLE_PATH, IOS);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('access-control-allow-origin')).toBe(IOS);
    const bundle = Schema.decodeUnknownSync(Bundle)(await answer.json());
    expect(bundle.name).toBe('connect');
    expect(bundle.entry).toBe('index.html');
    expect(bundle.files.map(({ path }) => path)).toEqual([
      'index.html',
      'assets/hub.js',
      'icon-192.png',
    ]);
    expect(shellAsked).toContain('/_kabuki/shell');
    for (const file of bundle.files) {
      const url = new URL(file.path, `${HUB}${HUB_BUNDLE_PATH}`);
      const served = await serve(url.pathname);
      expect(served.status).toBe(200);
      const bytes = await served.arrayBuffer();
      expect({ size: bytes.byteLength, sha256: await sha256(bytes) }).toEqual({
        size: file.size,
        sha256: file.sha256,
      });
    }
  });

  it('keeps one version while nothing changes', async () => {
    const first = (await (await serve(HUB_BUNDLE_PATH)).json()) as Bundle;
    const again = (await (await serve(HUB_BUNDLE_PATH)).json()) as Bundle;
    expect(first.version).toBe(again.version);
    expect(first.version).toMatch(/^[0-9a-f]{20}$/);
  });

  it('has no bundle when it was not built', async () => {
    const unbuilt = await cloudAs(null)(
      new Request(`${HUB}${HUB_BUNDLE_PATH}`),
      hub,
    );
    expect(unbuilt.status).toBe(404);
  });
});
