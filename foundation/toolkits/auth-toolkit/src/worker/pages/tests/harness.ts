import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Loading, Page, QueryCache, Router } from '@kestack/kabuki/routing';
import type { QueryResult } from '@kestack/std-toolkit/replica';
import type { Instance } from '@kestack/kabuki/types';
import { Api, ApiError, pagesData, signedOAuthQuery } from '../api/index.ts';
import type { Account, DeviceRequest, Grant, SignIn } from '../api/index.ts';
import { AppLive } from '../app.ts';
import { router } from '../router.ts';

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

export const harness = (server: Server) => {
  const env = pagesData({
    brand: { name: 'Acme' },
    maxAccounts: 5,
    cookieDomain: 'acme.localhost',
    origin: 'http://auth.acme.localhost',
    reads: undefined as never,
  });
  const calls: Record<string, number> = {};
  const gates: Record<string, Promise<void>> = {};
  const listeners = new Set<() => void>();
  let location = { pathname: '/', search: '', origin: env.origin };
  const left: Array<string> = [];
  const held: Record<string, Promise<void>> = {};

  const accounts = () => ({
    active: server.accounts.some(({ id }) => id === server.active)
      ? server.active
      : null,
    list: [...server.accounts],
  });
  const loader = <A>(name: string, read: () => A) =>
    Effect.suspend(() => {
      calls[name] = (calls[name] ?? 0) + 1;
      const data = read();
      return Effect.promise(() => gates[name] ?? Promise.resolve()).pipe(
        Effect.as(data),
      );
    });
  const page = () => ({ ...env, accounts: accounts() });

  const loaders = router.loaders({
    Home: () =>
      Effect.flatMap(
        loader('Home', () => {
          const data = page();
          const active = data.accounts.active;
          return active
            ? {
                ...data,
                signIns: [...(server.signIns[active] ?? [])],
                grants: [...(server.grants[active] ?? [])],
              }
            : undefined;
        }),
        (data) =>
          data
            ? Effect.succeed(data)
            : Effect.fail(Page.redirect(router.Login({ return_to: '/' }))),
      ),
    Login: (query) =>
      loader('Login', () => ({
        ...page(),
        continuing: signedOAuthQuery(query.search ?? '') ? 'Notes' : null,
      })),
    Device: (query) =>
      loader('Device', () => {
        const code = query.code ?? query.user_code;
        const found = code ? server.devices[code] : undefined;
        return {
          ...page(),
          lookup: !code
            ? null
            : found
              ? { _tag: 'Found' as const, ...found }
              : {
                  _tag: 'Failed' as const,
                  code: 'invalid_code',
                  message: 'No such code',
                },
        };
      }),
    Consent: (query) =>
      loader('Consent', () => {
        const signed = signedOAuthQuery(query.search ?? '');
        return {
          ...page(),
          request: signed
            ? {
                _tag: 'Found' as const,
                client: { id: 'notes', name: 'Notes', icon: null, uri: null },
                scopes: [],
                query: query.search ?? '',
              }
            : { _tag: 'Invalid' as const, message: 'Unsigned.' },
        };
      }),
    Error: () => loader('Error', page),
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
    deviceAnswer: ({ userCode, approve }) =>
      Effect.suspend(() => {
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
    consentAnswer: () => Effect.succeed('https://client.example/callback'),
    google: () => Effect.succeed('https://accounts.google.com/o/oauth2'),
    location: Effect.sync(() => location),
    leave: (url) => Effect.sync(() => void left.push(url)),
    onShown: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });

  const Root = Router.view(
    router,
    View.make(AppLive, () => null),
  );
  const loading = Layer.mergeAll(
    Loading.memory(router, loaders),
    QueryCache.layer({ maxEntries: 0 }),
  );

  const open = (path = '/') =>
    Runtime.scoped(Root.actor, {
      input: Root.startAt(path),
      layer: Layer.mergeAll(loading, api),
    });

  return {
    server,
    calls,
    left,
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
    at: (next: typeof location) => {
      location = next;
    },
  };
};

export const wait = (ms: number) =>
  Effect.promise(() => new Promise((done) => setTimeout(done, ms)));
export const settle = wait(400);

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
  const result = (
    find(app, name)?.data as
      | { readonly loader?: { readonly value: QueryResult<D, unknown> } }
      | undefined
  )?.loader?.value;
  return result?._tag === 'Success' ? result.value : undefined;
};

export const sendTo = (
  app: Runtime,
  name: string,
  message: { readonly _tag: string; readonly [field: string]: unknown },
) => app.at(find(app, name)!.path)?.send(message);

export const sendRouter = (
  app: Runtime,
  message: { readonly _tag: string; readonly [field: string]: unknown },
) => app.root.send(message);
