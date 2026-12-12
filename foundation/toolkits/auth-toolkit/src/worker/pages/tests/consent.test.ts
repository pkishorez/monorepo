import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { signInToContinue } from '../consent.ts';
import { router } from '../router.ts';
import {
  harness,
  run,
  sendRouter,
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
        const href = signInToContinue(request.query);
        const { route } = router.read(href);
        expect(new URLSearchParams(router.path(route).split('?')[1])).toEqual(
          new URLSearchParams(SIGNED),
        );
        sendRouter(app, { _tag: 'Pushed', route });
        yield* settle;
        expect(shownData(app, 'Login')?.continuing).toBe('Notes');
      }),
    ));
});
