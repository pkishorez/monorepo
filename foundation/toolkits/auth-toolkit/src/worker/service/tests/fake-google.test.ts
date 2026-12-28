import { describe, expect, it } from 'vitest';
import { memory } from '../database/memory.js';
import { fakeGoogle } from '../fake-google/index.js';
import type { AuthWorkerConfig } from '../shared/index.js';
import {
  applyCookies,
  baseURL,
  config,
  get,
  makeWith,
  origin,
  post,
  whoIs,
  type Worker,
} from './fixture.js';

const make = (overrides: Partial<AuthWorkerConfig> = {}) =>
  makeWith(memory)({ signIn: { google: fakeGoogle() }, ...overrides });

const start = async (worker: Worker, cookie = '', loginHint?: string) => {
  const response = await post(
    worker,
    '/sign-in/social',
    {
      provider: 'google',
      callbackURL: `${origin}/todos`,
      errorCallbackURL: `${baseURL}/login`,
      ...(loginHint ? { loginHint } : {}),
    },
    cookie ? { cookie } : {},
  );
  const { url } = (await response.json()) as { url: string };
  return { url: new URL(url), cookie: applyCookies(cookie, response) };
};

const callback = async (
  worker: Worker,
  cookie: string,
  answer: Record<string, string>,
) => {
  const response = await get(
    worker,
    `/callback/google?${new URLSearchParams(answer)}`,
    { cookie },
  );
  return {
    location: response.headers.get('location') ?? '',
    cookie: applyCookies(cookie, response),
  };
};

const signInAs = async (worker: Worker, name: string, cookie = '') => {
  const started = await start(worker, cookie);
  return callback(worker, started.cookie, {
    code: name,
    state: started.url.searchParams.get('state')!,
  });
};

const open = async (worker: Worker, path: string, cookie = '') => {
  let at = `${baseURL}/api/auth${path}`;
  let held = cookie;
  let response: Response;
  do {
    response = await worker.handler(
      new Request(at, { headers: held ? { cookie: held } : {} }),
    );
    held = applyCookies(held, response);
    at = response.headers.get('location') ?? at;
  } while (response.status === 302 && at.startsWith(baseURL));
  return { at, cookie: held, response };
};

const accounts = async (worker: Worker, cookie: string) =>
  (await (await get(worker, '/accounts', { cookie })).json()) as {
    active: string;
    accounts: { id: string; email: string; name: string }[];
  };

describe('fakeGoogle', () => {
  it('sends "Continue with Google" to its own page, never to Google', async () => {
    const { url } = await start(make());
    expect(url.origin + url.pathname).toBe(`${baseURL}/api/auth/fake/choose`);
  });

  it('signs in whoever is chosen, and goes back to the app', async () => {
    const worker = make();
    const ada = await signInAs(worker, 'ada');
    expect(ada.location).toBe(`${origin}/todos`);
    expect(await whoIs(worker, ada.cookie)).toBe('ada@kestack.test');
  });

  it('keeps several Accounts on one browser', async () => {
    const worker = make();
    const ada = await signInAs(worker, 'ada');
    const both = await signInAs(worker, 'ben', ada.cookie);
    const held = await accounts(worker, both.cookie);
    expect(held.active).toBe('fake-ben');
    expect(held.accounts.map(({ email }) => email).sort()).toEqual([
      'ada@kestack.test',
      'ben@kestack.test',
    ]);
  });

  it('gives a name the same User id on an empty database', async () => {
    const ids = await Promise.all(
      [make(), make()].map(async (worker) => {
        const { cookie } = await signInAs(worker, 'Ada Lovelace');
        return (await accounts(worker, cookie)).accounts[0];
      }),
    );
    expect(ids[0]).toMatchObject({
      id: 'fake-ada.lovelace',
      name: 'Ada Lovelace',
      email: 'ada.lovelace@kestack.test',
    });
    expect(ids[1]).toEqual(ids[0]);
  });

  it('offers Ada, Ben and everyone who signed in before', async () => {
    const worker = make();
    await signInAs(worker, 'cleo');
    const { url } = await start(worker);
    const page = await (await worker.handler(new Request(url))).text();
    for (const name of ['ada', 'ben', 'cleo'])
      expect(page).toContain(`${name}@kestack.test`);
  });

  it('fills in the Account a Device asked for', async () => {
    const worker = make();
    const { url } = await start(worker, '', 'cleo@kestack.test');
    const page = await (await worker.handler(new Request(url))).text();
    expect(page).toContain('value="cleo"');
  });

  it('writes nothing from its address into the page as HTML', async () => {
    const { response } = await open(
      make(),
      `/fake/choose?${new URLSearchParams({ state: '"><script>x</script>' })}`,
    );
    expect(await response.text()).not.toContain('<script>');
  });

  it('goes back to the Login Screen when cancelled', async () => {
    const worker = make();
    const { url, cookie } = await start(worker);
    const { location } = await callback(worker, cookie, {
      state: url.searchParams.get('state')!,
      error: 'access_denied',
    });
    expect(location).toBe(`${baseURL}/login?error=access_denied`);
  });

  it.each(['ada@gmail.com', 'a"b', ''])('refuses to be %j', async (name) => {
    const worker = make();
    const { location, cookie } = await signInAs(worker, name);
    expect(location).toContain('error=');
    expect(await whoIs(worker, cookie)).toBeUndefined();
  });

  it('asks `admit` as Google sign-in does', async () => {
    const worker = make({
      signIn: {
        google: fakeGoogle(),
        admit: ({ email }) => email.startsWith('ada'),
      },
    });
    const ben = await signInAs(worker, 'ben');
    expect(await whoIs(worker, ben.cookie)).toBeUndefined();
    const ada = await signInAs(worker, 'ada');
    expect(await whoIs(worker, ada.cookie)).toBe('ada@kestack.test');
  });

  it('counts no Account of another Auth Worker on the same browser', async () => {
    const worker = make();
    const others = Array.from(
      { length: 6 },
      (_, at) => `__Secure-better-auth.session_token_multi-${at}=other`,
    ).join('; ');
    const { cookie } = await signInAs(worker, 'ada', others);
    expect((await accounts(worker, cookie)).accounts).toHaveLength(1);
  });

  it('names its cookies apart from the real ones and from another domain', async () => {
    const { cookie } = await signInAs(make(), 'ada');
    expect(cookie).toContain('fake-auth.example.com.session_token=');
    expect(cookie).not.toContain('better-auth');
  });
});

describe('the sign-in link', () => {
  const link = (query: Record<string, string>) =>
    `/fake/sign-in?${new URLSearchParams(query)}`;

  it('signs in with no clicks, and lands on the app', async () => {
    const worker = make();
    const { at, cookie } = await open(
      worker,
      link({ as: 'ada', return_to: `${origin}/todos` }),
    );
    expect(at).toBe(`${origin}/todos`);
    expect(await whoIs(worker, cookie)).toBe('ada@kestack.test');
  });

  it('never leaves for an address outside the domain', async () => {
    const { response } = await open(
      make(),
      link({ as: 'ada', return_to: 'https://elsewhere.test' }),
    );
    expect(response.status).toBe(403);
  });

  it('says when it is not told who', async () => {
    const { response } = await open(make(), '/fake/sign-in');
    expect(response.status).toBe(400);
  });

  it('is not there with the real Google', async () => {
    const worker = make({ signIn: config.signIn });
    for (const path of [link({ as: 'ada' }), '/fake/choose?state=x']) {
      const { response } = await open(worker, path);
      expect(response.status).toBe(404);
    }
  });
});
