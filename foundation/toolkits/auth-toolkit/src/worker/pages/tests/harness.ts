import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Runtime } from '@kestack/kabuki';
import type { Instance } from '@kestack/kabuki/types';
import { expect, vi } from 'vitest';
import { App } from '../../views/app.tsx';
import { Api, ApiError, signedOAuthQuery } from '../api/index.ts';
import type {
  Account,
  DeviceRequest,
  Grant,
  PageName,
  SignIn,
} from '../api/index.ts';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { pagesLayer, readyOf, shownOf } from '../index.ts';
import type { Read, Shown } from '../index.ts';
import { routes } from '../routes.ts';

export const ada: Account = {
  id: 'ada',
  email: 'ada@acme.dev',
  name: 'Ada',
  image: null,
};
export const grace: Account = {
  id: 'grace',
  email: 'grace@acme.dev',
  name: 'Grace',
  image: null,
};

const signIn = (id: string, current: boolean): SignIn => ({
  id,
  name: current ? 'Chrome on macOS' : `acme-cli on ${id}`,
  kind: current ? 'browser' : 'device',
  app: current ? null : { id: 'acme-cli', name: 'Acme CLI', kind: 'cli' },
  note: null,
  current,
  createdAt: '2026-10-01T00:00:00.000Z',
  lastActiveAt: '2026-10-01T00:00:00.000Z',
  expiresAt: '2026-11-01T00:00:00.000Z',
});

export interface Server {
  active: string | null;
  accounts: Array<Account>;
  signIns: Record<string, Array<SignIn>>;
  grants: Record<string, Array<Grant>>;
  devices: Record<string, DeviceRequest>;
}

export const twoAccounts = (): Server => ({
  active: ada.id,
  accounts: [ada, grace],
  signIns: {
    ada: [signIn('ada-here', true), signIn('ada-laptop', false)],
    grace: [signIn('grace-here', true), signIn('grace-laptop', false)],
  },
  grants: { ada: [], grace: [] },
  devices: {},
});

type Query = Readonly<Record<string, string | undefined>> | string;

const paramsOf = (query: Query) =>
  new URLSearchParams(
    typeof query === 'string'
      ? query
      : Object.entries(query).flatMap(([key, value]) =>
          value === undefined ? [] : [[key, value]],
        ),
  );

const NAMES: Record<PageName, string> = {
  home: 'Home',
  login: 'Login',
  device: 'Device',
  consent: 'Consent',
  error: 'Error',
};

export const harness = (server: Server, storage = ReplicaMemory.layer()) => {
  const env = {
    brand: { name: 'Acme', logo: null, accent: null },
    maxAccounts: 5,
    cookieDomain: 'acme.localhost',
    origin: 'http://auth.acme.localhost',
    scopes: null,
    theme: null,
  };
  const calls: Record<string, number> = {};
  const failing: Record<string, ApiError> = {};
  const gates: Record<string, Promise<void>> = {};
  const listeners = new Set<() => void>();
  let location = { pathname: '/', search: '', origin: env.origin };
  const left: Array<string> = [];
  const consented: Array<Parameters<Api['Service']['consentAnswer']>[0]> = [];
  const approved: Array<Parameters<Api['Service']['deviceAnswer']>[0]> = [];
  const held: Record<string, Promise<void>> = {};

  const accounts = () => ({
    active: server.accounts.some(({ id }) => id === server.active)
      ? server.active
      : null,
    list: [...server.accounts],
  });
  const page = () => ({ ...env, accounts: accounts() });
  const ready = (data: unknown) => ({ _tag: 'Ready', data });

  const answers: Record<PageName, (query: URLSearchParams) => unknown> = {
    home: () => {
      const data = page();
      const active = data.accounts.active;
      return active
        ? ready({
            ...data,
            signIns: [...(server.signIns[active] ?? [])],
            grants: [...(server.grants[active] ?? [])],
          })
        : { _tag: 'Redirect', to: '/login?return_to=%2F' };
    },
    login: (query) =>
      ready({
        ...page(),
        continuing: signedOAuthQuery(query.toString()) ? 'Notes' : null,
      }),
    device: (query) => {
      const code = query.get('code') ?? query.get('user_code');
      const found = code ? server.devices[code] : undefined;
      return ready({
        ...page(),
        lookup: !code
          ? null
          : found
            ? { _tag: 'Found', ...found }
            : { _tag: 'Failed', code: 'invalid_code', message: 'No such code' },
      });
    },
    consent: (query) => {
      const signed = signedOAuthQuery(query.toString());
      return ready({
        ...page(),
        request: signed
          ? {
              _tag: 'Found',
              client: { id: 'notes', name: 'Notes', icon: null, uri: null },
              api: 'Notes API',
              scopes: [
                {
                  name: 'openid',
                  description: 'Know who you are',
                  optional: false,
                },
                {
                  name: 'notes:read',
                  description: 'Read your notes',
                  optional: true,
                },
                {
                  name: 'notes:write',
                  description: 'Change your notes',
                  optional: true,
                },
              ],
              query: signed,
            }
          : { _tag: 'Invalid', message: 'Unsigned.' },
      });
    },
    error: () => ready(page()),
  };

  const read = (name: PageName, query: Query) =>
    Effect.suspend(() => {
      const named = NAMES[name];
      calls[named] = (calls[named] ?? 0) + 1;
      const answer = answers[name](paramsOf(query));
      const failure = failing[named];
      return Effect.promise(() => gates[named] ?? Promise.resolve()).pipe(
        Effect.andThen(failure ? Effect.fail(failure) : Effect.succeed(answer)),
      );
    });

  const changed = (userId: string) =>
    server.active === userId
      ? Effect.void
      : Effect.fail(
          new ApiError({
            status: 409,
            code: 'account_changed',
            message: 'That account is no longer active here.',
          }),
        );
  const waitFor = (name: string) =>
    Effect.promise(() => held[name] ?? Promise.resolve());

  const api = Layer.succeed(Api, {
    page: read,
    accounts: Effect.sync(() => {
      const { active, list } = accounts();
      return { active, accounts: list };
    }),
    switchTo: (userId) =>
      Effect.andThen(waitFor('switchTo'), () =>
        server.accounts.some(({ id }) => id === userId)
          ? Effect.sync(() => {
              server.active = userId;
              return { active: userId };
            })
          : Effect.fail(
              new ApiError({
                status: 403,
                code: 'not_signed_in',
                message: 'That account is not signed in on this browser.',
              }),
            ),
      ),
    signOut: (userId) =>
      Effect.sync(() => {
        server.accounts = server.accounts.filter(({ id }) => id !== userId);
        if (server.active === userId)
          server.active = server.accounts[0]?.id ?? null;
        return { active: server.active };
      }),
    signOutAll: Effect.sync(() => {
      server.accounts = [];
      server.active = null;
    }),
    revokeSignIn: (id, userId) =>
      Effect.andThen(changed(userId), waitFor('revokeSignIn')).pipe(
        Effect.map(() => {
          server.signIns[userId] = (server.signIns[userId] ?? []).filter(
            (each) => each.id !== id,
          );
        }),
      ),
    revokeOtherSignIns: (userId) =>
      Effect.andThen(changed(userId), waitFor('revokeOthers')).pipe(
        Effect.map(() => {
          const before = server.signIns[userId] ?? [];
          server.signIns[userId] = before.filter((each) => each.current);
          return before.length - server.signIns[userId].length;
        }),
      ),
    revokeGrant: (id, userId) =>
      Effect.andThen(changed(userId), waitFor('revokeGrant')).pipe(
        Effect.map(() => {
          server.grants[userId] = (server.grants[userId] ?? []).filter(
            (each) => each.id !== id,
          );
        }),
      ),
    writeNote: ({ on, id, userId, note }) =>
      Effect.andThen(changed(userId), waitFor('writeNote')).pipe(
        Effect.map(() => {
          const written = note.trim() || null;
          const noted = <T extends { id: string; note: string | null }>(
            each: T,
          ): T => (each.id === id ? { ...each, note: written } : each);
          if (on === 'sign-ins')
            server.signIns[userId] = (server.signIns[userId] ?? []).map(noted);
          else
            server.grants[userId] = (server.grants[userId] ?? []).map(
              (grant) => ({
                ...grant,
                connections: grant.connections.map(noted),
              }),
            );
          return written;
        }),
      ),
    deviceAnswer: (answer) =>
      Effect.suspend(() => {
        approved.push(answer);
        const { userCode, approve } = answer;
        const found = server.devices[userCode];
        if (!found)
          return Effect.fail(
            new ApiError({
              status: 400,
              code: 'expired_code',
              message: 'That code expired.',
            }),
          );
        server.devices[userCode] = {
          ...found,
          status: approve ? 'approved' : 'denied',
        };
        return Effect.succeed(
          approve ? ('approved' as const) : ('denied' as const),
        );
      }),
    consentAnswer: (answer) =>
      Effect.sync(() => {
        consented.push(answer);
        return 'https://client.example/callback';
      }),
    google: () => Effect.succeed('https://accounts.google.com/o/oauth2'),
    location: Effect.sync(() => location),
    leave: (url) => Effect.sync(() => void left.push(url)),
    onShown: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });

  const open = (path = '/') =>
    Runtime.scoped(App.actor, {
      input: App.startAt(path),
      layer: pagesLayer(api, storage),
    });

  return {
    server,
    calls,
    left,
    consented,
    approved,
    open,
    shown: () => {
      for (const listener of listeners) listener();
    },
    hold: (name: string) => {
      let release!: () => void;
      gates[name] = new Promise((done) => (release = done));
      return () => {
        delete gates[name];
        release();
      };
    },
    holdAction: (name: string) => {
      let release!: () => void;
      held[name] = new Promise((done) => (release = done));
      return () => {
        delete held[name];
        release();
      };
    },
    fail: (name: string, offline = true) => {
      failing[name] = new ApiError({
        status: offline ? 0 : 500,
        code: offline ? 'network' : 'failed',
        message: offline ? 'Offline.' : 'The server broke.',
      });
      return () => {
        delete failing[name];
      };
    },
    at: (next: typeof location) => {
      location = next;
    },
  };
};

export const wait = (ms: number) =>
  Effect.promise(() => new Promise((done) => setTimeout(done, ms)));
export const quiet = wait(100);

export const until = (check: () => void, timeout = 4500) =>
  Effect.promise(() => vi.waitFor(check, { timeout, interval: 5 }));

export const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const walk = (at: Instance): ReadonlyArray<Instance> => [
  at,
  ...Object.values(at.children).flatMap((child) =>
    ((Array.isArray(child) ? child : [child]) as Array<Instance>).flatMap(walk),
  ),
];
export const find = (app: Runtime, name: string) =>
  walk(app.snapshot.root).find((each) => each.actor === name);

export const shownData = <D = Record<string, any>>(
  app: Runtime,
  name: string,
) => {
  const read = (
    find(app, name)?.data as
      | { readonly page?: { readonly value: Read<D> } }
      | undefined
  )?.page?.value;
  return read ? readyOf(read) : undefined;
};

export function drawnData<D = Record<string, any>>(
  app: Runtime,
  name: string,
): D | undefined;
export function drawnData<D = Record<string, any>>(
  app: Runtime,
  name: string,
  whole: true,
): Shown<D> | undefined;
export function drawnData(app: Runtime, name: string, whole = false) {
  const read = (
    find(app, name)?.data as
      | { readonly page?: { readonly value: Read<{ accounts: any }> } }
      | undefined
  )?.page?.value;
  const root = find(app, 'App')?.model as
    | { readonly known: string | null }
    | undefined;
  const known = root?.known ?? null;
  const shown = read ? shownOf(read, known) : undefined;
  if (whole) return shown;
  return shown?._tag === 'Success' ? shown.value : undefined;
}

export const loaded = (app: Runtime, name: string) =>
  until(() =>
    expect(drawnData(app, name, true)).toMatchObject({
      _tag: 'Success',
      refreshing: false,
    }),
  );

export const switchTo = (app: Runtime, name: string, account: Account) =>
  Effect.gen(function* () {
    sendTo(app, 'App', {
      _tag: 'SwitchChosen',
      userId: account.id,
      email: account.email,
    });
    yield* until(() => {
      expect(shownData(app, name)?.accounts.active).toBe(account.id);
      expect(find(app, 'App')?.model).toMatchObject({
        switching: null,
        busy: null,
      });
    });
  });

export const sendTo = (
  app: Runtime,
  name: string,
  message: { readonly _tag: string; readonly [field: string]: unknown },
) => app.at(find(app, name)!.path)?.send(message);

const router = (app: Runtime) =>
  find(app, 'Router')!.model as {
    readonly entries: ReadonlyArray<{ readonly route: unknown }>;
    readonly at: number;
  };

export const push = (app: Runtime, route: Parameters<typeof routes.path>[0]) =>
  app.root.send({ _tag: 'Pushed', url: routes.path(route), replace: false });

export const back = (app: Runtime) => app.root.send({ _tag: 'Went', by: -1 });

export const routeShown = (app: Runtime) => {
  const { entries, at } = router(app);
  return entries[at]?.route;
};
