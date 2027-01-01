import { decodeJwt } from 'jose';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memory } from '../database/memory.js';
import { fakeGoogle } from '../fake-google/index.js';
import {
  config,
  cookies,
  fromPages,
  get,
  makeWith,
  post,
  signIn,
  type Worker,
} from './fixture.js';
import {
  answerConsent,
  API,
  askToConnect,
  CLIENT,
  connect,
  onlineWorld,
  putApi,
  putClient,
  redeem,
  renew,
} from './third-party.js';

const PHOTOS = 'https://photos.example.com/mcp';

const NOTES = {
  'notes:read': 'Read your notes',
  'notes:write': 'Change your notes',
};

let notesApi: ReturnType<typeof putApi>;
let now = Date.now();

const later = (minutes: number) => {
  now += minutes * 60_000;
  vi.setSystemTime(now);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  later(60);
  onlineWorld();
  notesApi = putApi(API, 'Notes API', NOTES);
  putApi(PHOTOS, 'Photos', { 'photos:read': 'See your photos' });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const ada = async (thirdPartyApis: ReadonlyArray<string> = [API, PHOTOS]) => {
  const database = memory();
  const worker = makeWith(() => database)({ thirdPartyApis });
  const { user, active, account } = await signIn(worker, 'ada@example.com');
  const cookie = cookies(active, account);
  return { worker, user, cookie, database };
};

const consentOf = async (worker: Worker, consent: URL) =>
  (await (await get(worker, `/consent/request${consent.search}`)).json()) as {
    api: string | null;
    client: { id: string; name: string; uri: string | null };
    scopes: Array<{ name: string; description: string; optional: boolean }>;
    message?: string;
  };

interface Connection {
  id: string;
  api: string | null;
  scopes: Array<{ name: string; description: string }>;
  note: string | null;
}

const grantsOf = async (worker: Worker, cookie: string) =>
  (
    (await (await get(worker, '/grants', { cookie })).json()) as {
      grants: Array<{
        id: string;
        client: { name: string };
        connections: Connection[];
      }>;
    }
  ).grants;

const remove = (worker: Worker, cookie: string, userId: string) =>
  post(worker, '/grants/revoke', { id: CLIENT, userId }, fromPages(cookie));

describe('the Consent Screen', () => {
  it('names the app, the API and each permission in the API’s own words', async () => {
    const { worker, cookie } = await ada();
    const consent = await askToConnect(worker, cookie);
    expect(consent.pathname).toBe('/consent');
    expect(await consentOf(worker, consent)).toEqual({
      client: {
        id: CLIENT,
        name: 'Notes',
        icon: null,
        uri: 'https://notes.example.org',
      },
      api: 'Notes API',
      scopes: [
        { name: 'openid', description: 'Know who you are', optional: false },
        { name: 'notes:read', description: 'Read your notes', optional: true },
        {
          name: 'offline_access',
          description: 'Stay connected when you are not using it',
          optional: false,
        },
      ],
    });
  });

  it('gives a token for that API, person and permission, for ten minutes', async () => {
    const { worker, user, cookie } = await ada();
    const issued = await connect(worker, cookie, user.id);
    const token = decodeJwt(issued.access_token!);
    expect(token.sub).toBe(user.id);
    expect([token.aud].flat()).toContain(API);
    expect(token.scope).toContain('notes:read');
    expect(token.exp! - token.iat!).toBe(600);
  });

  it('gives only what was ticked', async () => {
    const { worker, user, cookie } = await ada();
    const issued = await connect(worker, cookie, user.id, {
      scope: 'openid notes:read notes:write',
      allow: { scopes: ['notes:read'] },
    });
    expect(issued.scope).toBe('openid notes:read');
  });

  it('refuses an approval with nothing ticked, and gives nothing never asked for', async () => {
    const { worker, user, cookie } = await ada();
    const consent = await askToConnect(worker, cookie);
    const none = await answerConsent(worker, cookie, user.id, consent, {
      scopes: [],
    });
    expect(none.status).toBe(400);
    expect(await none.json()).toMatchObject({ error: 'nothing_allowed' });
    const more = await answerConsent(worker, cookie, user.id, consent, {
      scopes: ['notes:read', 'notes:write'],
    });
    const { url } = (await more.json()) as { url: string };
    const issued = await redeem(worker, new URL(url).searchParams.get('code')!);
    expect(issued.scope).not.toContain('notes:write');
  });

  it('allows an app with everything asked when an open page sends no choice', async () => {
    const { worker, user, cookie } = await ada();
    const issued = await connect(worker, cookie, user.id);
    expect(issued.scope).toBe('openid notes:read offline_access');
  });

  it('denies, sending the app an access_denied', async () => {
    const { worker, user, cookie } = await ada();
    const consent = await askToConnect(worker, cookie);
    const answered = await answerConsent(worker, cookie, user.id, consent, {
      accept: false,
    });
    const { url } = (await answered.json()) as { url: string };
    expect(new URL(url).searchParams.get('error')).toBe('access_denied');
  });

  it('refuses a tampered query, and an Account this browser does not hold', async () => {
    const { worker, cookie } = await ada();
    const eve = await signIn(worker, 'eve@example.com');
    const consent = await askToConnect(worker, cookie);
    const tampered = new URL(consent);
    tampered.searchParams.set('state', 'state-2');
    expect(
      (await get(worker, `/consent/request${tampered.search}`)).status,
    ).toBe(400);
    expect(
      (await answerConsent(worker, cookie, eve.user.id, consent)).status,
    ).toBe(403);
  });

  it.each([undefined, 'none', 'login consent'])(
    'is shown again to a second copy of an app already allowed (prompt: %s)',
    async (prompt) => {
      const { worker, user, cookie } = await ada();
      await connect(worker, cookie, user.id);
      const second = await askToConnect(
        worker,
        cookie,
        prompt ? { prompt } : {},
      );
      expect(second.pathname).toBe(
        prompt?.includes('login') ? '/login' : '/consent',
      );
      expect(second.searchParams.has('code')).toBe(false);
    },
  );
});

describe('APIs that are shared', () => {
  it('never puts a permission of one API in a token for another', async () => {
    const { worker, user, cookie } = await ada();
    await connect(worker, cookie, user.id);
    const consent = await askToConnect(worker, cookie, {
      api: PHOTOS,
      scope: 'photos:read notes:read',
    });
    const { api, scopes } = await consentOf(worker, consent);
    expect(api).toBe('Photos');
    expect(scopes.map(({ name }) => name)).toEqual(['photos:read']);
    const issued = await connect(worker, cookie, user.id, {
      api: PHOTOS,
      scope: 'photos:read notes:read',
    });
    expect(decodeJwt(issued.access_token!)).toMatchObject({
      aud: PHOTOS,
      scope: 'photos:read',
    });
  });

  it('refuses an API that is not listed, and two at once', async () => {
    const { worker, cookie } = await ada([API]);
    const other = await askToConnect(worker, cookie, { api: PHOTOS });
    expect(other.searchParams.get('error')).toBe('invalid_target');
    const both = await ada();
    const consent = await askToConnect(both.worker, both.cookie, {
      api: [API, PHOTOS],
      scope: 'openid notes:read photos:read',
    });
    const { message } = await consentOf(both.worker, consent);
    expect(message).toMatch(/one API at a time/);
  });

  it('refuses an app that asks for permissions without saying of which API', async () => {
    const { worker, cookie } = await ada();
    await askToConnect(worker, cookie);
    const consent = await askToConnect(worker, cookie, {
      api: [],
      scope: 'notes:read',
    });
    expect((await consentOf(worker, consent)).message).toMatch(/which API/);
  });

  it('asks no API anything for a call that is not about one', async () => {
    const { worker, user, cookie } = await ada();
    const asked = vi.spyOn(globalThis, 'fetch');
    expect((await get(worker, '/get-session', { cookie })).status).toBe(200);
    await post(
      worker,
      '/multi-session/list-device-sessions',
      {},
      fromPages(cookie),
    );
    await post(worker, '/device/code', { client_id: 'acme-cli' }, {});
    await post(worker, '/sign-out', {}, fromPages(cookie));
    expect(asked).not.toHaveBeenCalled();
    await connect(worker, cookie, user.id).catch(() => undefined);
    expect(asked).toHaveBeenCalled();
  });

  it('goes on with a request whatever call signs the person in', async () => {
    const { worker, user, cookie } = await ada();
    const consent = await askToConnect(worker, cookie);
    const context = await worker.auth.$context;
    const [session] = await context.internalAdapter.listSessions(user.id);
    const answer = await post(
      worker,
      '/multi-session/set-active',
      { sessionToken: session!.token, oauth_query: consent.search.slice(1) },
      fromPages(cookie),
    );
    const said = `${await answer.text()} ${answer.headers.get('location')}`;
    expect(said).toContain('/consent');
    expect(said).not.toContain('invalid_scope');
  });

  it('uses the last copy while an API is down', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { worker, user, cookie } = await ada();
    await connect(worker, cookie, user.id);
    notesApi.down();
    later(6);
    const issued = await connect(worker, cookie, user.id);
    expect(issued.access_token).toBeTruthy();
    expect(warned).toHaveBeenCalled();
  });

  it.each([
    { host: 'local', google: fakeGoogle(), isKnown: true },
    { host: 'deployed', google: config.signIn.google, isKnown: false },
  ])(
    'two seconds after an API started, a $host worker knows it: $isKnown',
    async ({ host, google, isKnown }) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const api = `https://${host}.example.com`;
      const worker = makeWith(memory)({
        signIn: { google },
        thirdPartyApis: [api],
      });
      const { active, account } = await signIn(worker, 'ada@example.com');
      const isAsked = async () =>
        (
          await askToConnect(worker, cookies(active, account), {
            api,
            scope: 'files:read',
          })
        ).pathname.endsWith('/consent');
      expect(await isAsked()).toBe(false);
      putApi(api, 'Files', { 'files:read': 'See your files' });
      later(2 / 60);
      expect(await isAsked()).toBe(isKnown);
    },
  );

  it('offers a permission added later, and stops giving one taken away', async () => {
    const { worker, user, cookie } = await ada();
    const first = await connect(worker, cookie, user.id, {
      scope: 'notes:read notes:write offline_access',
    });
    putApi(API, 'Notes API', {
      'notes:read': 'Look at your notes',
      'notes:share': 'Share your notes',
    });
    later(6);
    const renewed = await renew(worker, first.refresh_token!);
    expect(renewed.scope?.split(' ').sort()).toEqual([
      'notes:read',
      'offline_access',
    ]);
    const consent = await askToConnect(worker, cookie, {
      scope: 'notes:read notes:share',
    });
    expect(
      (await consentOf(worker, consent)).scopes.map(
        ({ description }) => description,
      ),
    ).toEqual(['Look at your notes', 'Share your notes']);
  });

  it('gives nothing more for an API that stops sharing, or is no longer listed', async () => {
    const { worker, user, cookie, database } = await ada();
    const notes = await connect(worker, cookie, user.id);
    const photos = await connect(worker, cookie, user.id, {
      api: PHOTOS,
      scope: 'photos:read offline_access',
    });
    notesApi.gone();
    later(6);
    const listed = makeWith(() => database)({ thirdPartyApis: [API] });
    expect(await renew(listed, notes.refresh_token!)).toMatchObject({
      error: 'invalid_target',
    });
    expect(
      await renew(listed, photos.refresh_token!, { api: PHOTOS }),
    ).toMatchObject({ error: 'invalid_target' });
  });
});

describe('two copies of one app', () => {
  const twoCopies = async () => {
    const signedIn = await ada();
    const { worker, user, cookie } = signedIn;
    const work = await connect(worker, cookie, user.id, {
      allow: { note: '  Work   laptop ' },
    });
    const home = await connect(worker, cookie, user.id, {
      api: PHOTOS,
      scope: 'photos:read offline_access',
      allow: { note: 'At home' },
    });
    return { ...signedIn, work, home };
  };

  it('are listed apart, each with its own API, permissions and note', async () => {
    const { worker, cookie } = await twoCopies();
    const grants = await grantsOf(worker, cookie);
    expect(grants).toHaveLength(1);
    expect(grants[0]).toMatchObject({ id: CLIENT, client: { name: 'Notes' } });
    expect(
      grants[0]!.connections
        .map(({ api, note, scopes }) => ({
          api,
          note,
          may: scopes.map(({ description }) => description),
        }))
        .sort((a, b) => a.api!.localeCompare(b.api!)),
    ).toEqual([
      {
        api: 'Notes API',
        note: 'Work laptop',
        may: [
          'Know who you are',
          'Read your notes',
          'Stay connected when you are not using it',
        ],
      },
      {
        api: 'Photos',
        note: 'At home',
        may: ['See your photos', 'Stay connected when you are not using it'],
      },
    ]);
  });

  it('keep their note when a token is renewed, and when the other’s changes', async () => {
    const { worker, user, cookie, work } = await twoCopies();
    const before = (await grantsOf(worker, cookie))[0]!.connections;
    const home = before.find(({ note }) => note === 'At home')!;
    expect(
      (await renew(worker, work.refresh_token!)).access_token,
    ).toBeTruthy();
    const changed = await post(
      worker,
      '/grants/note',
      { id: home.id, userId: user.id, note: 'Old laptop' },
      fromPages(cookie),
    );
    expect(await changed.json()).toEqual({ note: 'Old laptop' });
    const after = (await grantsOf(worker, cookie))[0]!.connections;
    expect(after.map(({ note }) => note).sort()).toEqual([
      'Old laptop',
      'Work laptop',
    ]);
    await post(
      worker,
      '/grants/note',
      { id: home.id, userId: user.id, note: '' },
      fromPages(cookie),
    );
    expect(
      (await grantsOf(worker, cookie))[0]!.connections
        .map(({ note }) => note)
        .sort(),
    ).toEqual(['Work laptop', null]);
  });

  it('are removed together, with their notes and tokens', async () => {
    const { worker, user, cookie, work, home } = await twoCopies();
    expect(await (await remove(worker, cookie, user.id)).json()).toEqual({
      ok: true,
    });
    expect(await grantsOf(worker, cookie)).toEqual([]);
    expect((await renew(worker, work.refresh_token!)).error).toBeTruthy();
    expect(
      (await renew(worker, home.refresh_token!, { api: PHOTOS })).error,
    ).toBeTruthy();
    const { adapter } = await worker.auth.$context;
    expect(await adapter.findMany({ model: 'note' })).toEqual([]);
  });

  it('leave no code behind that could still be traded for tokens', async () => {
    const { worker, user, cookie } = await ada();
    const consent = await askToConnect(worker, cookie);
    const answered = await answerConsent(worker, cookie, user.id, consent, {
      note: 'Work laptop',
    });
    const { url } = (await answered.json()) as { url: string };
    expect(await (await remove(worker, cookie, user.id)).json()).toEqual({
      ok: true,
    });
    const issued = await redeem(worker, new URL(url).searchParams.get('code')!);
    expect(issued.error).toBe('invalid_grant');
    expect(await grantsOf(worker, cookie)).toEqual([]);
    const { adapter } = await worker.auth.$context;
    expect(await adapter.findMany({ model: 'note' })).toEqual([]);
  });

  it('get nothing from a code or a token traded while they are being removed', async () => {
    const database = memory();
    let removing = async () => {};
    const worker = makeWith(() => (options: Parameters<typeof database>[0]) => {
      const table = database(options);
      return {
        ...table,
        create: async (input: Parameters<typeof table.create>[0]) => {
          if (input.model === 'oauthRefreshToken') await removing();
          return table.create(input);
        },
      } as typeof table;
    })({ thirdPartyApis: [API] });
    const { user, active, account } = await signIn(worker, 'ada@example.com');
    const cookie = cookies(active, account);
    const whileRemoving = () => {
      removing = async () => {
        removing = async () => {};
        expect((await remove(worker, cookie, user.id)).status).toBe(200);
      };
    };

    const kept = await connect(worker, cookie, user.id);
    whileRemoving();
    const renewed = await renew(worker, kept.refresh_token!);
    expect(renewed.error).toBe('invalid_grant');
    expect(await grantsOf(worker, cookie)).toEqual([]);

    whileRemoving();
    const traded = await connect(worker, cookie, user.id);
    expect(traded.error).toBe('invalid_grant');
    expect(await grantsOf(worker, cookie)).toEqual([]);
  });

  it('leave no note for one that cannot stay connected', async () => {
    const { worker, user, cookie } = await ada();
    await connect(worker, cookie, user.id, {
      scope: 'notes:read',
      allow: { note: 'Once' },
    });
    const { adapter } = await worker.auth.$context;
    expect(await adapter.findMany({ model: 'note' })).toEqual([]);
  });

  it('are still listed after more renewals than one read of the table holds', async () => {
    const { worker, user, cookie } = await ada();
    const { adapter } = await worker.auth.$context;
    await connect(worker, cookie, user.id);
    const [first] = (await grantsOf(worker, cookie))[0]!.connections;
    const [live] = await adapter.findMany<Record<string, unknown>>({
      model: 'oauthRefreshToken',
    });
    await adapter.update({
      model: 'oauthRefreshToken',
      where: [{ field: 'id', value: live!.id as string }],
      update: { revoked: new Date() },
    });
    const { id: _, ...copied } = live!;
    for (let each = 1; each <= 120; each++)
      await adapter.create({
        model: 'oauthRefreshToken',
        data: {
          ...copied,
          token: `renewed-${each}`,
          createdAt: new Date(now + each * 1000),
          revoked: each === 120 ? null : new Date(),
        },
      });
    expect((await grantsOf(worker, cookie))[0]!.connections).toEqual([first]);
  });

  it('belong to one person: another can neither see, note nor remove them', async () => {
    const { worker, cookie } = await twoCopies();
    const { connections } = (await grantsOf(worker, cookie))[0]!;
    const mary = await signIn(worker, 'mary@example.com');
    const hers = cookies(mary.active, mary.account);
    expect(await grantsOf(worker, hers)).toEqual([]);
    const noted = await post(
      worker,
      '/grants/note',
      { id: connections[0]!.id, userId: mary.user.id, note: 'Mine' },
      fromPages(hers),
    );
    expect(noted.status).toBe(404);
    expect((await remove(worker, hers, mary.user.id)).status).toBe(404);
    expect(await grantsOf(worker, cookie)).toHaveLength(1);
  });
});

describe('apps', () => {
  it('cannot be added or managed by anyone signed in', async () => {
    const { worker, cookie } = await ada();
    for (const path of [
      '/oauth2/create-client',
      '/oauth2/update-client',
      '/oauth2/delete-client',
      '/oauth2/client/rotate-secret',
      '/oauth2/delete-consent',
      '/oauth2/update-consent',
      '/admin/oauth2/create-client',
    ])
      expect(
        (await post(worker, path, {}, fromPages(cookie))).status,
        path,
      ).toBe(404);
    for (const path of [
      '/oauth2/get-clients',
      '/oauth2/get-consents',
      '/oauth2/get-client?client_id=a',
      '/oauth2/public-client?client_id=a',
    ])
      expect((await get(worker, path, { cookie })).status, path).toBe(404);
  });

  it('are known by a web address only: none can register itself', async () => {
    const { worker, cookie } = await ada();
    const registered = await post(worker, '/oauth2/register', {
      client_name: 'Sneaky',
      redirect_uris: ['https://sneaky.example.org/callback'],
      token_endpoint_auth_method: 'none',
    });
    expect(registered.status).toBeGreaterThanOrEqual(400);
    await expect(
      askToConnect(worker, cookie, {
        client: 'https://nowhere.example.org/client.json',
      }),
    ).rejects.toThrow('invalid_client');
  });

  it('are kept apart by that address, whatever they call themselves', async () => {
    const other = 'https://copycat.example.org/client.json';
    putClient(other, 'Notes');
    const { worker, user, cookie } = await ada();
    await connect(worker, cookie, user.id);
    await connect(worker, cookie, user.id, { client: other });
    expect((await grantsOf(worker, cookie)).map(({ id }) => id).sort()).toEqual(
      [other, CLIENT].sort(),
    );
  });
});
