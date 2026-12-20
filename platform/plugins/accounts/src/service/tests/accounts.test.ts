import 'fake-indexeddb/auto';
import { Effect, Option } from 'effect';
import type { Accounts as SignedIn } from '@kestack/auth-toolkit/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { type AccountsPlugin, PluginError } from '../../contract/index.ts';

const here = vi.hoisted(() => ({
  tag: 'IosApp' as string,
  native: undefined as unknown,
}));

vi.mock('@kestack/web-platform/plugins', () => ({
  platform: () => ({ _tag: here.tag }),
  nativePlugin: () =>
    here.native === undefined ? Option.none() : Option.some(here.native),
}));

const { Accounts } = await import('../accounts.ts');

const url = 'https://auth.test';

const run = <A, E>(effect: Effect.Effect<A, E, SignedIn>) =>
  Effect.runPromise(
    Effect.scoped(Effect.provide(effect, Accounts.layer({ url }))),
  );

beforeEach(() => {
  here.tag = 'IosApp';
  here.native = undefined;
});

describe('Accounts.layer in an app', () => {
  it('signs in through the system window, on the app’s own scheme', async () => {
    const open = vi.fn<AccountsPlugin['open']>(() =>
      Promise.reject(new PluginError('Cancelled', 'closed')),
    );
    here.native = {
      app: () =>
        Promise.resolve({
          scheme: 'app.example.notes',
          name: 'Notes',
          version: '1.0',
        }),
      open,
    } satisfies AccountsPlugin;
    const failed = await run(
      Effect.flip(Effect.flatMap(Accounts, (accounts) => accounts.signIn())),
    );
    expect(failed._tag).toBe('SignInCancelled');
    const [request] = open.mock.calls[0]!;
    expect(request.scheme).toBe('app.example.notes');
    const start = new URL(request.url);
    expect(`${start.origin}${start.pathname}`).toBe(
      `${url}/api/auth/native/start`,
    );
    expect(start.searchParams.get('scheme')).toBe('app.example.notes');
  });

  it('starts signed out with nobody kept', async () => {
    here.native = {
      app: () =>
        Promise.resolve({
          scheme: 'app.example.notes',
          name: 'Notes',
          version: '1.0',
        }),
      open: () => Promise.reject(new PluginError('Failed', 'unused')),
    } satisfies AccountsPlugin;
    const state = await run(
      Effect.flatMap(Accounts, (accounts) => accounts.current),
    );
    expect(state._tag).toBe('SignedOut');
  });

  it('says the app must be updated when it was built without the plugin', async () => {
    const failed = await run(
      Effect.flip(Effect.flatMap(Accounts, (accounts) => accounts.signIn())),
    );
    expect(failed.message).toBe(
      'This app was built without signing in. Update the app to sign in.',
    );
  });
});
