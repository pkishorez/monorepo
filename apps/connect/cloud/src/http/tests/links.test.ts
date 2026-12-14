import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ONLINE_WITHIN } from '@kestack/connect-cloud-contract/heartbeat';
import {
  LINK_MAX_AGE,
  pluginFilePath,
  pluginLinkPath,
  readFileLink,
  signFileLink,
} from '@kestack/connect-cloud-contract/forward';
import { type LinkGiven } from '@kestack/connect-plugin-contract/shared';
import {
  as,
  cloudAs,
  now,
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
});

const HUB = 'https://connect.kishore.test';

const ELSEWHERE = 'https://elsewhere.kishore.test';

const LINK = `${HUB}${pluginLinkPath('todos')}`;

const FILES = `${HUB}${pluginFilePath('todos', '')}`;

const NOTES_FILES = `${HUB}${pluginFilePath('notes', '')}`;

const ask = (
  user: User | null,
  url: string,
  init: RequestInit & { readonly origin?: string } = {},
) => {
  const { origin, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (user !== null) headers.set('cookie', user.cookie);
  if (origin !== undefined) headers.set('origin', origin);
  return cloudAs(user)(new Request(url, { ...rest, headers }));
};

const linkFor = async (user: User, computer: string, path: string) => {
  const response = await ask(user, LINK, {
    method: 'POST',
    origin: HUB,
    body: JSON.stringify({ computer, path }),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as LinkGiven;
};

describe('a signed link to one file', () => {
  it('is given to the signed-in User through the Hub, for a day, and reaches that one file with no cookie, ranges kept', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l1')));
    const given = await linkFor(ada, 'l1', 'videos/talk.mp4');
    expect(given.until).toBe(now + LINK_MAX_AGE);
    expect(given.url.startsWith(FILES)).toBe(true);
    const token = given.url.slice(FILES.length);
    expect(readFileLink(token)).toMatchObject({
      user: ada.principal.user.id,
      plugin: 'todos',
      computer: 'l1',
      path: 'videos/talk.mp4',
    });
    const got = await ask(null, `${given.url}?x=1`, {
      headers: { range: 'bytes=0-99' },
    });
    expect(got.status).toBe(200);
    const head = await ask(null, given.url, { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://l1.tunnel.test/plugins/todos/files/videos/talk.mp4',
      'https://l1.tunnel.test/plugins/todos/files/videos/talk.mp4',
    ]);
    expect(tunnels[0]!.request.headers.get('range')).toBe('bytes=0-99');
    expect(tunnels[1]!.request.method).toBe('HEAD');
  });

  it('opens a file as a download, never as a page on the Hub’s origin, and is not refused for the account a frame expects', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l1page')));
    const given = await linkFor(ada, 'l1page', 'notes/page.html');
    const opened = await ask(null, given.url, {
      headers: { 'expect-user': 'someone-else' },
    });
    expect(opened.status).toBe(200);
    expect(opened.headers.get('content-security-policy')).toBe(
      "sandbox; default-src 'none'",
    );
    expect(opened.headers.get('content-disposition')).toBe('attachment');
    expect(opened.headers.get('x-content-type-options')).toBe('nosniff');
    const switched = await ask(ada, LINK, {
      method: 'POST',
      origin: HUB,
      headers: { 'expect-user': 'someone-else' },
      body: JSON.stringify({ computer: 'l1page', path: 'a.mp4' }),
    });
    expect(switched.status).toBe(409);
  });

  it('reaches a file whose name has spaces, other letters or %', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l1names')));
    const given = await linkFor(ada, 'l1names', 'my clips/100% é.mp4');
    expect((await ask(null, given.url)).status).toBe(200);
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://l1names.tunnel.test/plugins/todos/files/my%20clips/100%25%20%C3%A9.mp4',
    ]);
  });

  it('is refused from any page but the Hub, signed out, or for a Computer or path that is not allowed', async () => {
    const ada = await signInWithTodos('ada');
    const bob = await signInWithTodos('bob');
    await runningAll(ada, (m) => m.Report(reportOf('l2')));
    await runningAll(bob, (m) => m.Report(reportOf('l2bob')));
    const body = JSON.stringify({ computer: 'l2', path: 'a.mp4' });
    for (const origin of [
      ELSEWHERE,
      'https://todos-plugin.kishore.test',
      undefined,
    ])
      expect(
        (
          await ask(ada, LINK, {
            method: 'POST',
            body,
            ...(origin === undefined ? {} : { origin }),
          })
        ).status,
      ).toBe(403);
    expect(
      (
        await ask(null, LINK, {
          method: 'POST',
          origin: HUB,
          body,
        })
      ).status,
    ).toBe(401);
    expect((await ask(ada, LINK, { origin: HUB })).status).toBe(405);
    const notYours = await ask(ada, LINK, {
      method: 'POST',
      origin: HUB,
      body: JSON.stringify({ computer: 'l2bob', path: 'a.mp4' }),
    });
    expect(notYours.status).toBe(404);
    const escape = await ask(ada, LINK, {
      method: 'POST',
      origin: HUB,
      body: JSON.stringify({ computer: 'l2', path: '../db.sqlite' }),
    });
    expect(escape.status).toBe(400);
    expect(tunnels).toHaveLength(0);
  });

  it('opens nothing else: not another path, Computer or Plugin, not once expired or altered, and never a POST', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l3')));
    await runningAll(ada, (m) => m.Report(reportOf('l4')));
    const given = await linkFor(ada, 'l3', 'a.mp4');
    const token = given.url.slice(FILES.length);
    const [body, signature] = token.split('.') as [string, string];
    const altered = await signFileLink('key-l3', {
      ...readFileLink(token)!,
      computer: 'l4',
    });
    const otherPath = await signFileLink('wrong', {
      ...readFileLink(token)!,
      path: 'b.mp4',
    });
    for (const bad of [
      `${FILES}${otherPath.split('.')[0]}.${signature}`,
      `${FILES}${altered.split('.')[0]}.${signature}`,
      `${FILES}${body}.${signature.slice(1)}A`,
      `${NOTES_FILES}${token}`,
      `${FILES}nonsense`,
    ])
      expect((await ask(null, bad)).status).toBe(403);
    expect(
      (await ask(null, given.url, { method: 'POST', body: 'x' })).status,
    ).toBe(405);
    setNow(given.until + 1);
    await runningAll(ada, (m) => m.Report(reportOf('l3')));
    expect((await ask(null, given.url)).status).toBe(403);
    expect(tunnels).toHaveLength(0);
  });

  it('goes on working after the Computer changes its key, which it does every hour', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l6')));
    const given = await linkFor(ada, 'l6', 'a.mp4');
    await runningAll(ada, (m) =>
      m.Report({ ...reportOf('l6'), key: 'next-key' }),
    );
    expect((await ask(null, given.url)).status).toBe(200);
    expect(tunnels).toHaveLength(1);
  });

  it('still passes every check of the forward: the Plugin on that Computer, and the Computer online', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l5')));
    await runningAll(ada, (m) => m.Report(reportOf('l5-other')));
    const given = await linkFor(ada, 'l5', 'a.mp4');
    await as(ada, (m) => m.TurnOff({ id: 'l5', plugin: 'todos' }));
    expect((await ask(null, given.url)).status).toBe(404);
    await as(ada, (m) =>
      m.TurnOn({ id: 'l5', plugin: 'todos', runner: 'process' }),
    );
    tunnels.length = 0;
    setNow(Date.now() + ONLINE_WITHIN);
    expect((await ask(null, given.url)).status).toBe(503);
    expect(tunnels).toHaveLength(0);
  });
});
