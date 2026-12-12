import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ONLINE_WITHIN } from '@kestack/connect-protocol/heartbeat';
import {
  FILE_LINK_PREFIX,
  LINK_MAX_AGE,
  LINK_PATH,
  type LinkGiven,
  readFileLink,
  signFileLink,
} from '@kestack/connect-protocol/forward';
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
} from './world.js';

beforeAll(setUp);

afterEach(() => {
  setNow(Date.now());
  tunnels.length = 0;
});

const DOOR = 'https://todos-plugin.kishore.test';

const NOTES = 'https://notes-plugin.kishore.test';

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
  const response = await ask(user, `${DOOR}${LINK_PATH}`, {
    method: 'POST',
    origin: DOOR,
    body: JSON.stringify({ computer, path }),
  });
  expect(response.status).toBe(200);
  return (await response.json()) as LinkGiven;
};

describe('a signed link to one file', () => {
  it('is given to the signed-in User from the Plugin’s own origin, for a day, and reaches that one file with no cookie, ranges kept', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l1')));
    const given = await linkFor(ada, 'l1', 'videos/talk.mp4');
    expect(given.until).toBe(now + LINK_MAX_AGE);
    expect(given.url.startsWith(`${DOOR}${FILE_LINK_PREFIX}`)).toBe(true);
    const token = given.url.slice(`${DOOR}${FILE_LINK_PREFIX}`.length);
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

  it('reaches a file whose name has spaces, other letters or %', async () => {
    const ada = await signInWithTodos('ada');
    await runningAll(ada, (m) => m.Report(reportOf('l1names')));
    const given = await linkFor(ada, 'l1names', 'my clips/100% é.mp4');
    expect((await ask(null, given.url)).status).toBe(200);
    expect(tunnels.map(({ url }) => url)).toEqual([
      'https://l1names.tunnel.test/plugins/todos/files/my%20clips/100%25%20%C3%A9.mp4',
    ]);
  });

  it('is refused from another origin, signed out, or for a Computer or path that is not allowed', async () => {
    const ada = await signInWithTodos('ada');
    const bob = await signInWithTodos('bob');
    await runningAll(ada, (m) => m.Report(reportOf('l2')));
    await runningAll(bob, (m) => m.Report(reportOf('l2bob')));
    const body = JSON.stringify({ computer: 'l2', path: 'a.mp4' });
    for (const origin of [NOTES, 'https://connect.kishore.test', undefined])
      expect(
        (
          await ask(ada, `${DOOR}${LINK_PATH}`, {
            method: 'POST',
            body,
            ...(origin === undefined ? {} : { origin }),
          })
        ).status,
      ).toBe(403);
    expect(
      (
        await ask(null, `${DOOR}${LINK_PATH}`, {
          method: 'POST',
          origin: DOOR,
          body,
        })
      ).status,
    ).toBe(401);
    expect(
      (await ask(ada, `${DOOR}${LINK_PATH}`, { origin: DOOR })).status,
    ).toBe(405);
    const notYours = await ask(ada, `${DOOR}${LINK_PATH}`, {
      method: 'POST',
      origin: DOOR,
      body: JSON.stringify({ computer: 'l2bob', path: 'a.mp4' }),
    });
    expect(notYours.status).toBe(404);
    const escape = await ask(ada, `${DOOR}${LINK_PATH}`, {
      method: 'POST',
      origin: DOOR,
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
    const token = given.url.slice(`${DOOR}${FILE_LINK_PREFIX}`.length);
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
      `${DOOR}${FILE_LINK_PREFIX}${otherPath.split('.')[0]}.${signature}`,
      `${DOOR}${FILE_LINK_PREFIX}${altered.split('.')[0]}.${signature}`,
      `${DOOR}${FILE_LINK_PREFIX}${body}.${signature.slice(1)}A`,
      `${NOTES}${FILE_LINK_PREFIX}${token}`,
      `${DOOR}${FILE_LINK_PREFIX}nonsense`,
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
