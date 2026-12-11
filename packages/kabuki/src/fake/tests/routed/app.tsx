import { Effect, Schema, Stream } from 'effect';
import { Actor } from '../../../core/index.ts';
import { View } from '../../../react/index.ts';
import { Page, Router } from '../../../routing/public.ts';
import { FakeWorld, Story } from '../../index.ts';
import { Accounts, AccountLive, accounts } from '../app.ts';

const DeviceShape = Page.define({
  path: '/',
  requires: [Accounts],
  state: { Checking: {}, SignedOut: {}, SignedIn: { user: Schema.String } },
  message: {
    Seen: { checked: Schema.Boolean, user: Schema.NullOr(Schema.String) },
  },
});
const About = Page.define({ path: '/about' });
const Home = Page.define({ pages: { Device: DeviceShape, About } });

export const DeviceLive = DeviceShape.build({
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
const AboutLive = About.build();
const HomeLive = Home.build({
  pages: { Device: DeviceLive, About: AboutLive },
});

const HomeView = View.make(HomeLive, () => null);

export const router = Router.define(Home);
export const RoutedApp = Router.view(router, HomeView);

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
