import { Effect, Layer } from 'effect';
import { afterAll, expect, it, vi } from 'vitest';
import { fakeGuard, fakeSignIn, fakeSigning } from '@kestack/auth-toolkit/fake';
import { CloudForLauncher } from '@kestack/connect-contracts/cloud/for-launcher';
import { server } from '@kestack/rpc-toolkit/rpc/http';
import { Cloud } from '../services/cloud/contract/index.ts';
import { cloudLayer } from '../services/cloud/real/index.ts';

const broken = () => Effect.die('the database is away');

const answer = server(
  CloudForLauncher,
  Layer.merge(
    CloudForLauncher.toLayer({
      About: broken,
      CheckIn: broken,
    }),
    fakeGuard.rpc(),
  ),
);

vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
  answer(new Request(input, init)),
);
afterAll(() => vi.unstubAllGlobals());

it('takes a Cloud that breaks while answering for one to ask again', async () => {
  const failures = await Effect.runPromise(
    Effect.gen(function* () {
      const cloud = yield* Cloud;
      return yield* Effect.all([
        Effect.flip(cloud.check),
        Effect.flip(
          cloud.checkIn({
            computerId: 'mac',
            launcherVersion: '1.0.0',
            problem: null,
          }),
        ),
      ]);
    }).pipe(
      Effect.provide(
        cloudLayer('https://cloud.test').pipe(
          Layer.provide(fakeSigning(fakeSignIn('ada@kestack.test', 'ada'))),
        ),
      ),
    ),
  );
  expect(failures.map(({ _tag }) => _tag)).toEqual([
    'CloudUnreachable',
    'CloudUnreachable',
  ]);
});
