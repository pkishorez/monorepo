import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { signInToContinue } from '../consent.ts';
import { routes } from '../routes.ts';
import {
  harness,
  run,
  sendTo,
  find,
  push,
  grace,
  loaded,
  quiet,
  switchTo,
  until,
  shownData,
  twoAccounts,
  wait,
} from './harness.ts';

const SIGNED =
  'client_id=notes&redirect_uri=https%3A%2F%2Fnotes.example%2Fcb&scope=openid+notes%3Aread&state=xyz&ba_iat=1&ba_param=ba_iat&ba_param=client_id&ba_param=redirect_uri&ba_param=scope&ba_param=state&sig=abc';

const signedOut = () => ({ ...twoAccounts(), accounts: [], active: null });

describe('Sign in to continue', () => {
  it('moves to the Login Screen with the signed query whole', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(signedOut());
        const app = yield* tab.open(`/consent?${SIGNED}`);
        yield* loaded(app, 'Consent');
        const request = shownData(app, 'Consent')?.request;
        expect(request?._tag).toBe('Found');
        expect(signInToContinue(request.query)).toBe(`/login?${SIGNED}`);
        const read = routes.read(signInToContinue(request.query));
        if (read._tag !== 'Found') throw new Error(`read ${read._tag}`);
        expect(read.path).toBe(`/login?${SIGNED}`);
        push(app, read.route);
        yield* until(() =>
          expect(shownData(app, 'Login')?.continuing).toBe('Notes'),
        );
      }),
    ));
});

describe('Allow', () => {
  const allow = { _tag: 'Allowed', userId: 'ada', note: 'Work' };
  const untick = (name: string) => ({
    _tag: 'ScopeTicked',
    name,
    allowed: false,
  });

  it('allows what is ticked, and what cannot be left out', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open(`/consent?${SIGNED}`);
        yield* loaded(app, 'Consent');
        sendTo(app, 'Consent', untick('notes:write'));
        sendTo(app, 'Consent', allow);
        yield* until(() =>
          expect(tab.left).toEqual(['https://client.example/callback']),
        );
        expect(tab.consented).toEqual([
          {
            query: SIGNED,
            userId: 'ada',
            accept: true,
            scopes: ['openid', 'notes:read'],
            note: 'Work',
          },
        ]);
      }),
    ));

  it('does nothing with nothing ticked', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open(`/consent?${SIGNED}`);
        yield* loaded(app, 'Consent');
        sendTo(app, 'Consent', untick('notes:read'));
        sendTo(app, 'Consent', untick('notes:write'));
        sendTo(app, 'Consent', allow);
        yield* quiet;
        expect(tab.consented).toEqual([]);
        expect(find(app, 'Consent')?.state).toMatchObject({ _tag: 'Asking' });
      }),
    ));

  it('forgets what was unticked once another request is asked', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open(`/consent?${SIGNED}`);
        yield* loaded(app, 'Consent');
        sendTo(app, 'Consent', untick('notes:write'));
        yield* wait(10);
        expect(find(app, 'Consent')?.model).toMatchObject({
          refused: ['notes:write'],
        });
        const other = routes.read(
          `/consent?${SIGNED.replace('state=xyz', 'state=abc')}`,
        );
        if (other._tag !== 'Found') throw new Error(`read ${other._tag}`);
        push(app, other.route);
        yield* until(() =>
          expect(find(app, 'Consent')?.model).toMatchObject({ refused: [] }),
        );
      }),
    ));

  it('keeps what was unticked after another Account is switched to', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open(`/consent?${SIGNED}`);
        yield* loaded(app, 'Consent');
        sendTo(app, 'Consent', untick('notes:write'));
        yield* switchTo(app, 'Consent', grace);
        yield* quiet;
        expect(find(app, 'Consent')?.model).toMatchObject({
          refused: ['notes:write'],
        });
      }),
    ));
});
