import { Effect } from 'effect';
import type { Runtime } from '@kestack/kabuki';
import { describe, expect, it } from 'vitest';
import { SWITCH_DELAY, SWITCH_MINIMUM } from '../app.ts';
import type { Read } from '../index.ts';
import {
  find,
  harness,
  run,
  sendTo,
  loaded,
  quiet,
  until,
  shownData,
  twoAccounts,
  wait,
} from './harness.ts';

type Switching = {
  readonly userId: string;
  readonly shownAt: number | null;
  readonly step: string;
} | null;

const root = (app: Runtime) =>
  find(app, 'App')!.model as {
    readonly busy: string | null;
    readonly switching: Switching;
    readonly toasts: ReadonlyArray<{ readonly text: string }>;
  };

const homeResult = (app: Runtime) =>
  (
    find(app, 'Home')?.data as
      | { readonly page?: { readonly value: Read<unknown> } }
      | undefined
  )?.page?.value._tag;

const choose = (app: Runtime, userId: string) =>
  sendTo(app, 'App', {
    _tag: 'SwitchChosen',
    userId,
    email: `${userId}@acme.dev`,
  });

describe('an Account Switch from the Account menu', () => {
  it('a slow one shows after the delay, holds the page shown, and swaps in the new data in one step', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        const confirm = tab.holdAction('switchTo');
        const load = tab.hold('Home');
        choose(app, 'grace');
        yield* wait(50);
        expect(root(app).switching).toMatchObject({ shownAt: null });
        yield* until(() =>
          expect(root(app).switching?.shownAt).toEqual(expect.any(Number)),
        );
        confirm();
        yield* wait(SWITCH_MINIMUM + 100);
        expect(root(app).switching?.step).toBe('confirmed');
        expect(homeResult(app)).toBe('Success');
        expect(shownData(app, 'Home')?.accounts.active).toBe('ada');
        load();
        yield* until(() => {
          expect(homeResult(app)).toBe('Success');
          expect(shownData(app, 'Home')?.accounts.active).toBe('grace');
          expect(root(app).switching).toBeNull();
        });
        expect(root(app).busy).toBeNull();
        expect(root(app).toasts.map(({ text }) => text)).toEqual([
          'Switched to grace@acme.dev',
        ]);
      }),
    ));

  it('a quick one never shows', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        choose(app, 'grace');
        yield* until(() => {
          expect(root(app).switching).toBeNull();
          expect(shownData(app, 'Home')?.accounts.active).toBe('grace');
        }, SWITCH_DELAY);
      }),
    ));

  it('once shown, stays shown the minimum, though it lands at once', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        const confirm = tab.holdAction('switchTo');
        choose(app, 'grace');
        yield* until(() =>
          expect(root(app).switching?.shownAt).toEqual(expect.any(Number)),
        );
        confirm();
        yield* wait(50);
        expect(shownData(app, 'Home')?.accounts.active).toBe('grace');
        expect(root(app).switching?.step).toBe('landed');
        yield* until(() => expect(root(app).switching).toBeNull());
      }),
    ));

  it('one that fails keeps the Account shown, and says why', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        yield* quiet;
        const loads = tab.calls['Home'];
        choose(app, 'nobody');
        yield* until(() => expect(root(app).toasts).toHaveLength(1));
        yield* quiet;
        expect(root(app).switching).toBeNull();
        expect(root(app).busy).toBeNull();
        expect(root(app).toasts.map(({ text }) => text)).toEqual([
          'That account is not signed in on this browser.',
        ]);
        expect(shownData(app, 'Home')?.accounts.active).toBe('ada');
        expect(tab.calls['Home']).toBe(loads);
      }),
    ));

  it('asks nothing more while one is under way', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        const confirm = tab.holdAction('switchTo');
        choose(app, 'grace');
        sendTo(app, 'App', {
          _tag: 'SignOutChosen',
          userId: 'ada',
          email: 'ada@acme.dev',
        });
        confirm();
        yield* until(() =>
          expect(shownData(app, 'Home')?.accounts.active).toBe('grace'),
        );
        yield* quiet;
        expect(tab.server.accounts.map(({ id }) => id)).toEqual([
          'ada',
          'grace',
        ]);
        expect(shownData(app, 'Home')?.accounts.active).toBe('grace');
      }),
    ));
});
