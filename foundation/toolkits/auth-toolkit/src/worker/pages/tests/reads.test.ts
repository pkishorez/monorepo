import { Effect } from 'effect';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { describe, expect, it } from 'vitest';
import { accountsKey, shownOf } from '../index.ts';
import type { Read } from '../index.ts';
import type { Accounts } from '../api/index.ts';
import { routes } from '../routes.ts';
import {
  drawnData,
  find,
  harness,
  push,
  routeShown,
  run,
  sendTo,
  loaded,
  quiet,
  until,
  twoAccounts,
} from './harness.ts';
import type { Server } from './harness.ts';

const visit = (
  disk: ReturnType<typeof ReplicaMemory.shared>,
  server: Server,
  path: string,
  name: string,
) =>
  run(
    Effect.gen(function* () {
      const app = yield* harness(server, disk.layer()).open(path);
      yield* loaded(app, name);
      yield* quiet;
    }),
  );

const signedOut = () => ({ ...twoAccounts(), accounts: [], active: null });

describe('a page read', () => {
  it('is drawn at once on the next visit, from what this browser kept, and checked again behind it', async () => {
    const disk = ReplicaMemory.shared();
    await visit(disk, twoAccounts(), '/', 'Home');
    await run(
      Effect.gen(function* () {
        const again = harness(twoAccounts(), disk.layer());
        const open = again.hold('Home');
        const app = yield* again.open('/');
        yield* until(() =>
          expect(drawnData(app, 'Home', true)).toMatchObject({
            _tag: 'Success',
            refreshing: true,
          }),
        );
        open();
        yield* loaded(app, 'Home');
      }),
    );
  });

  it('of a one-time request, the Device and Consent Screens, is never kept past the tab', async () => {
    const disk = ReplicaMemory.shared();
    const server = twoAccounts();
    server.devices = {
      AAAA1111: { userCode: 'AAAA1111', status: 'pending', app: 'cli' },
    };
    await visit(disk, server, '/device?code=AAAA1111', 'Device');
    await run(
      Effect.gen(function* () {
        const again = harness(server, disk.layer());
        const open = again.hold('Device');
        const app = yield* again.open('/device?code=AAAA1111');
        yield* quiet;
        expect(drawnData(app, 'Device', true)).toEqual({ _tag: 'Pending' });
        open();
      }),
    );
  });

  it('that answers Redirect leaves, drawing only the placeholder, and forgets what Home kept', async () => {
    const disk = ReplicaMemory.shared();
    await visit(disk, twoAccounts(), '/', 'Home');
    await run(
      Effect.gen(function* () {
        const again = harness(signedOut(), disk.layer());
        const app = yield* again.open('/');
        yield* until(() =>
          expect(routeShown(app)).toEqual(routes.Login({ return_to: '/' })),
        );
        yield* quiet;
      }),
    );
    await run(
      Effect.gen(function* () {
        const after = harness(signedOut(), disk.layer());
        const open = after.hold('Home');
        const third = yield* after.open('/');
        yield* quiet;
        expect(drawnData(third, 'Home', true)).toEqual({ _tag: 'Pending' });
        open();
      }),
    );
  });

  it('that fails with nothing kept says why, offline or not, and Try again reads it', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const back = tab.fail('Home');
        const app = yield* tab.open('/');
        yield* until(() =>
          expect(drawnData(app, 'Home', true)).toMatchObject({
            _tag: 'Failure',
            offline: true,
          }),
        );
        back();
        sendTo(app, 'Home', { _tag: 'Retried' });
        yield* until(() =>
          expect(drawnData(app, 'Home')?.accounts.active).toBe('ada'),
        );
      }),
    ));

  it('that fails behind what is shown keeps it, and says it could not update', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        tab.fail('Home', false);
        sendTo(app, 'Home', { _tag: 'Retried' });
        yield* until(() =>
          expect(drawnData(app, 'Home', true)).toMatchObject({
            _tag: 'Success',
            trouble: { offline: false },
          }),
        );
      }),
    ));

  it('is read again when the tab is shown again', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        yield* quiet;
        const reads = tab.calls['Home'];
        tab.shown();
        yield* quiet;
        expect(tab.calls['Home']).toBe((reads ?? 0) + 1);
      }),
    ));
});

describe('what a page draws of its read', () => {
  const ada = {
    accounts: { active: 'ada', list: [{ id: 'ada' }] },
  } as unknown as { accounts: Accounts };
  const success = (fetching: boolean, stale = false): Read<typeof ada> => ({
    _tag: 'Success',
    value: ada,
    fetching,
    stale,
    paused: false,
    hasOlder: false,
    loadingOlder: false,
    at: 0,
  });

  it('only the placeholder once the answer is Redirect, even with a copy kept', () =>
    expect(
      shownOf(
        {
          _tag: 'Failure',
          error: { _tag: 'Redirected', to: '/login' },
          value: ada,
          fetching: false,
          failures: 1,
        },
        null,
      ),
    ).toEqual({ _tag: 'Pending' }));

  it('a copy for another Account only once it is checked', () => {
    const grace = accountsKey({ active: 'grace', list: [] });
    expect(shownOf(success(true, true), grace)).toEqual({ _tag: 'Pending' });
    expect(shownOf(success(false), grace)._tag).toBe('Success');
  });

  it('what it showed before while the next read is first asked', () =>
    expect(shownOf({ _tag: 'Pending' }, null, ada)).toMatchObject({
      _tag: 'Success',
      refreshing: true,
    }));
});

describe('signing out here', () => {
  it('forgets every page this browser kept', async () => {
    const disk = ReplicaMemory.shared();
    await run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts(), disk.layer());
        const app = yield* tab.open('/');
        yield* loaded(app, 'Home');
        push(app, routes.Device());
        yield* loaded(app, 'Device');
        yield* quiet;
        sendTo(app, 'App', {
          _tag: 'SignOutAllChosen',
        });
        yield* until(() => {
          expect(tab.server.accounts).toEqual([]);
          expect(find(app, 'App')?.model).toMatchObject({ busy: null });
        });
        yield* quiet;
      }),
    );
    await run(
      Effect.gen(function* () {
        const again = harness(twoAccounts(), disk.layer());
        const open = again.hold('Home');
        const next = yield* again.open('/');
        yield* quiet;
        expect(drawnData(next, 'Home', true)).toEqual({ _tag: 'Pending' });
        open();
      }),
    );
  });
});
