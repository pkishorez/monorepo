import type { Effect, Scope } from 'effect';
import { expectTypeOf } from 'vitest';
import { FakeWorld, Story } from '../index.ts';
import type {
  ControlStep,
  Report,
  SendStep,
  Stage,
  Story as StoryType,
} from '../types.ts';
import {
  DeviceLive,
  accountStories,
  computerStories,
  device,
  worldOf,
  accounts,
} from './app.ts';
import { computers } from './fakes.ts';

expectTypeOf(device('opens')).toEqualTypeOf<
  StoryType<typeof DeviceLive, never>
>();
expectTypeOf(
  device('adds', { steps: [device.send({ _tag: 'Added', name: 'mac' })] }),
).toEqualTypeOf<StoryType<typeof DeviceLive, SendStep>>();
expectTypeOf(
  device.send({ _tag: 'Added', name: 'mac' }),
).toEqualTypeOf<SendStep>();
expectTypeOf(
  Story.control('accounts', 'SignInAs', {}),
).toEqualTypeOf<ControlStep>();
expectTypeOf(Story.play).returns.toEqualTypeOf<Effect.Effect<Report>>();
expectTypeOf(Story.headless(DeviceLive, worldOf())).toEqualTypeOf<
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
device.child('printer', computerStories);

// @ts-expect-error `computers` is an `each`: name the key
device.send('computers', { _tag: 'Locked' });
// @ts-expect-error `computers` is an `each`: name the key
device.child('computers', computerStories);
// @ts-expect-error `account` is one Child: it takes no key
device.send('account', 'ada', { _tag: 'Nicknamed', nickname: 'Countess' });
// @ts-expect-error `account` is one Child: it takes no key
device.child('account', 'ada', accountStories);

device.child('account', accountStories);
device.child('computers', 'mac', computerStories);
// @ts-expect-error a Computer's Stories are not an Account's
device.child('account', computerStories);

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
  // @ts-expect-error an Account's Stories are placed with `child`
  next: accountStories,
});

// @ts-expect-error a world of the computers Fake alone does not serve Accounts
Story.headless(DeviceLive, FakeWorld.make([computers]));

FakeWorld.make([accounts], {
  stories: [
    device('opens', { steps: [Story.control('accounts', 'EndSignIn', {})] }),
  ],
});
FakeWorld.make([accounts], {
  stories: [
    // @ts-expect-error an opening cannot Send: the app has not started
    device('opens', { steps: [device.send({ _tag: 'Added', name: 'mac' })] }),
  ],
});
