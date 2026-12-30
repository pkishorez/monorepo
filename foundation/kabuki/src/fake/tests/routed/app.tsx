import { Effect, Schema, Stream } from 'effect';
import { Actor } from '../../../core/index.ts';
import { View } from '../../../renderers/react/view/index.ts';
import { Router } from '../../../renderers/react/routing/public.ts';
import {
  Navigation,
  Route,
  Router as Move,
} from '../../../shared/routing/public.ts';
import { FakeWorld, Scene, Step } from '../../index.ts';
import { Accounts, AccountLive, accounts } from '../app.ts';

const routes = Router.define({
  Device: Route.at('/'),
  About: Route.at('/about'),
  Desk: Route.at('/desks/:name', {
    children: { Drawer: Route.at('/:drawer') },
  }),
});

const Drawer = Actor.define('Drawer', {
  props: { drawer: Schema.String },
  model: { open: Schema.Boolean },
  message: { Pulled: {} },
}).build({
  init: () => ({ model: { open: false } }),
  on: { Pulled: () => ({ model: { open: true } }) },
});

const Desk = Actor.define('Desk', {
  requires: [Navigation],
  props: { name: Schema.String },
  message: { DrawerChosen: { drawer: Schema.String } },
}).build({
  on: {
    DrawerChosen: ({ drawer }, { props }) => ({
      command: Move.push(routes.Desk.Drawer({ name: props.name, drawer })),
    }),
  },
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
export const House = Actor.define('House', {
  requires: [Navigation],
  message: { DeskChosen: { name: Schema.String } },
}).build({
  on: {
    DeskChosen: ({ name }) => ({ command: Move.push(routes.Desk({ name })) }),
  },
});
const HouseView = View.make(House, () => null);
const DeviceView = View.make(DeviceLive, () => null);
const DeskView = View.make(Desk, () => null);
const DrawerView = View.make(Drawer, () => null);

export const RoutedApp = Router.mount(routes, {
  view: HouseView,
  routes: {
    Device: { view: DeviceView },
    About: {},
    Desk: {
      view: DeskView,
      props: ({ params }) => ({ name: params.name }),
      routes: {
        Drawer: {
          view: DrawerView,
          props: ({ params }) => ({ drawer: params.drawer }),
        },
      },
    },
  },
});

const device = Scene.for(DeviceLive);
const account = Scene.for(AccountLive);
const house = Scene.for(House);
const desk = Scene.for(Desk);
const drawer = Scene.for(Drawer);

export const scenes = [
  device.opens('The user opens the app as Ada', {
    steps: [Step.control('accounts', 'SignInAs', { name: 'Ada' })],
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
  house.opens('The user walks in', {
    next: [
      house('goes to the oak desk', {
        steps: [house.send({ _tag: 'DeskChosen', name: 'oak' })],
        next: [
          house.route('Desk', [
            desk('chooses the top drawer', {
              steps: [desk.send({ _tag: 'DrawerChosen', drawer: 'top' })],
              expect: (one) => one.props?.name === 'oak',
              next: [
                desk.route('Drawer', [
                  drawer('pulls it open', {
                    steps: [drawer.send({ _tag: 'Pulled' })],
                    expect: (one) =>
                      one.model.open && one.props?.drawer === 'top',
                  }),
                ]),
              ],
            }),
          ]),
        ],
      }),
    ],
  }),
];

export const world = FakeWorld.make([accounts], { scenes });
