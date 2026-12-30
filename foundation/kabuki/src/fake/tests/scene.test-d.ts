import type { Effect, Scope } from 'effect';
import { expectTypeOf } from 'vitest';
import { FakeWorld, Scene, Step } from '../index.ts';
import type {
  ControlStep,
  Opening,
  Report,
  SendStep,
  Stage,
  Scene as SceneType,
} from '../types.ts';
import {
  DeviceLive,
  accountScenes,
  computerScenes,
  device,
  worldOf,
  accounts,
} from './app.ts';
import { computers } from './fakes.ts';

expectTypeOf(device.opens('opens')).toEqualTypeOf<Opening<typeof DeviceLive>>();
expectTypeOf(device('opens')).toEqualTypeOf<
  SceneType<typeof DeviceLive, never, false>
>();
expectTypeOf(
  device('adds', { steps: [device.send({ _tag: 'Added', name: 'mac' })] }),
).toEqualTypeOf<SceneType<typeof DeviceLive, SendStep, false>>();
expectTypeOf(
  device.send({ _tag: 'Added', name: 'mac' }),
).toEqualTypeOf<SendStep>();
expectTypeOf(
  Step.control('accounts', 'SignInAs', {}),
).toEqualTypeOf<ControlStep>();
expectTypeOf(Scene.play).returns.toEqualTypeOf<Effect.Effect<Report>>();
expectTypeOf(Scene.headless(DeviceLive, worldOf())).toEqualTypeOf<
  Effect.Effect<Stage, never, Scope.Scope>
>();

device.send('account', { _tag: 'Nicknamed', nickname: 'Countess' });
device.send('computers', 'mac', { _tag: 'Locked' });
// @ts-expect-error the Device has no Message `Nope`
device.send({ _tag: 'Nope' });
// @ts-expect-error `Added` needs its name
device.send({ _tag: 'Added' });
// @ts-expect-error `Locked` is a Computer's, not an Account's
device.send('account', { _tag: 'Locked' });

// @ts-expect-error the Device has no Child `printer`
device.send('printer', { _tag: 'Locked' });
// @ts-expect-error the Device has no Child `printer`
device.child('printer', computerScenes);

// @ts-expect-error `computers` is an `each`: name the key
device.send('computers', { _tag: 'Locked' });
// @ts-expect-error `computers` is an `each`: name the key
device.child('computers', computerScenes);
// @ts-expect-error `account` is one Child: it takes no key
device.send('account', 'ada', { _tag: 'Nicknamed', nickname: 'Countess' });
// @ts-expect-error `account` is one Child: it takes no key
device.child('account', 'ada', accountScenes);

device.child('account', accountScenes);
device.child('computers', 'mac', computerScenes);
// @ts-expect-error a Computer's Scenes are not an Account's
device.child('account', computerScenes);

device('signs in', {
  expect: (one) =>
    one._tag === 'SignedIn' &&
    one.state.user === 'Ada' &&
    one.children.account.model.nickname === 'Ada' &&
    one.children.computers.every(({ key }) => key !== ''),
});
device('signs out', {
  // @ts-expect-error SignedOut has no user
  expect: (one) => one._tag === 'SignedOut' && one.state.user === 'Ada',
});
device('signs out', {
  // @ts-expect-error SignedOut holds no Children
  expect: (one) => one._tag === 'SignedOut' && one.children.account,
});
device('checks', {
  // @ts-expect-error the Model has no `name`
  expect: (one) => one.model.name === 'mac',
});

device('opens', {
  // @ts-expect-error an Account's Scenes are placed with `child`
  next: accountScenes,
});

// @ts-expect-error a world of the computers Fake alone does not serve Accounts
Scene.headless(DeviceLive, FakeWorld.make([computers]));

FakeWorld.make([accounts], {
  scenes: [
    device.opens('opens', {
      steps: [Step.control('accounts', 'EndSignIn', {})],
    }),
  ],
});
device.opens('opens', {
  // @ts-expect-error an opening cannot Send: the app has not started
  steps: [device.send({ _tag: 'Added', name: 'mac' })],
});
FakeWorld.make([accounts], {
  scenes: [
    // @ts-expect-error an opening is written with scene.opens
    device('opens', { steps: [Step.control('accounts', 'EndSignIn', {})] }),
  ],
});
