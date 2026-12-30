import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { View } from '../../view/index.ts';
import { FakeWorld, Scene, Step } from '../../../../fake/index.ts';
import {
  AccountLive,
  DeviceLive,
  accounts,
} from '../../../../fake/tests/app.ts';
import { Router } from '../public.ts';
import { Route } from '../../../../shared/routing/public.ts';

const routes = Router.define({
  Device: Route.at('/'),
  About: Route.at('/about'),
});

const DeviceView = View.make(DeviceLive, () => null);

const App = Router.mount(routes, {
  routes: { Device: { view: DeviceView }, About: {} },
});

const device = Scene.for(DeviceLive);
const account = Scene.for(AccountLive);

const world = FakeWorld.make([accounts], {
  scenes: [
    device.opens('opens as Ada', {
      steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
      expect: (one) => one._tag === 'SignedIn',
      next: [
        device.child('account', [
          account('picks a nickname', {
            steps: [account.send({ _tag: 'Nicknamed', nickname: 'Countess' })],
            expect: (one) => one.model.nickname === 'Countess',
          }),
        ]),
      ],
    }),
  ],
});

const play = (url: string, id: string) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const stage = yield* Scene.headless(App, world, { url });
        return yield* Scene.play(stage, id, { timeout: 100 });
      }),
    ),
  );

describe('Scene.headless with a mounted app', () => {
  it("plays an opening on its Route's Actor, at a URL", async () => {
    const report = await play('/', 'opens-as-ada/account/picks-a-nickname');
    expect(report.failure).toBeNull();
    expect(report.ok).toBe(true);
  });

  it('fails where the URL draws no Instance of the opening', async () => {
    const report = await play('/about', 'opens-as-ada');
    expect(report.ok).toBe(false);
  });
});
