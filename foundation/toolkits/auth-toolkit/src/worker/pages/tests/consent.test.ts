import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { signInToContinue } from '../consent.ts';
import { routes } from '../routes.ts';
import {
  harness,
  run,
  push,
  settle,
  shownData,
  twoAccounts,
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
        yield* settle;
        const request = shownData(app, 'Consent')?.request;
        expect(request?._tag).toBe('Found');
        expect(signInToContinue(request.query)).toBe(`/login?${SIGNED}`);
        const read = routes.read(signInToContinue(request.query));
        if (read._tag !== 'Found') throw new Error(`read ${read._tag}`);
        expect(read.path).toBe(`/login?${SIGNED}`);
        push(app, read.route);
        yield* settle;
        expect(shownData(app, 'Login')?.continuing).toBe('Notes');
      }),
    ));
});
