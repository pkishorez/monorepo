import { Effect, Schema, Stream } from 'effect';
import { Actor } from '../../../core/index.ts';
import { View } from '../../../renderers/react/view/index.ts';
import { Router } from '../../../renderers/react/routing/public.ts';
import { Route } from '../../../shared/routing/public.ts';
import { FakeWorld, Story } from '../../index.ts';
import { Accounts, AccountLive, accounts } from '../app.ts';

const routes = Router.define({
  Device: Route.at('/'),
  About: Route.at('/about'),
});

const Device = Actor.define('Device', {
  requires: [Accounts],
  state: { Checking: {}, SignedOut: {}, SignedIn: { user: Schema.String } },
  message: {
    Seen: { checked: Schema.Boolean, user: Schema.NullOr(Schema.String) },
  },
});
export const DeviceLive = Device.build({
  init: () => ({ state: { _tag: 'Checking' } }),
  workers: {
    follow: {
      run: (self) =>
        Effect.gen(function* () {
          const { changes } = yield* Accounts;
          yield* Stream.runForEach(changes, ({ checked, user }) =>
            self.send({ _tag: 'Seen', checked, user }),
          );
        }),
    },
  },
  on: {
    Seen: ({ checked, user }) => ({
      state: !checked
        ? { _tag: 'Checking' }
        : user === null
          ? { _tag: 'SignedOut' }
          : { _tag: 'SignedIn', user },
    }),
  },
  states: {
    SignedIn: {
      children: {
        account: Actor.child(AccountLive, {
          input: ({ state }) => ({ user: state.user }),
        }),
      },
    },
  },
});
const DeviceView = View.make(DeviceLive, () => null);

export const RoutedApp = Router.mount(routes, {
  routes: { Device: { view: DeviceView }, About: {} },
});

const device = Story.for(DeviceLive);
const account = Story.for(AccountLive);

export const stories = [
  device('The user opens the app as Ada', {
    steps: [Story.control('accounts', 'SignInAs', { name: 'Ada' })],
    expect: (one) => one._tag !== 'Checking',
    next: [
      device('is signed in', {
        expect: (one) => one._tag === 'SignedIn' && one.state.user === 'Ada',
        next: [
          device.child('account', [
            account('picks a nickname', {
              steps: [
                account.send({ _tag: 'Nicknamed', nickname: 'Countess' }),
              ],
              expect: (one) => one.model.nickname === 'Countess',
            }),
          ]),
        ],
      }),
    ],
  }),
];

export const world = FakeWorld.make([accounts], { stories });
