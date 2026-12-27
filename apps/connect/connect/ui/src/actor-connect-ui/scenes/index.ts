import { Locator, Scene } from '@kestack/kabuki/fake';
import {
  connectProcess,
  withOneComputer,
  withTwoComputers,
} from '../children/actor-tabs/scenes/index.ts';
import { ConnectUi } from '../index.ts';

const scene = Scene.for(ConnectUi);

const signsInOn = (computer: 'ada-mini') =>
  Scene.control(`${computer}.signIn`, 'SignInElsewhere', {
    email: 'ada@kestack.test',
    name: 'Ada',
  });

const saysSignedIn = [
  scene.click(Locator.role('button', { name: 'Connect another Computer' })),
  scene.click(Locator.role('button', { name: 'I’ve signed in there' })),
];

export const scenes = [
  scene.opens('Opens Connect as Ada, who runs it on her MacBook', {
    see: [Locator.text('Ada-MacBook'), Locator.text('Your Apps go here')],
    expect: (_, world) => connectProcess(world, 'ada-macbook').running !== null,
    next: [
      scene.child('tabs', withOneComputer),
      scene('Ada signs in on her Mini too', {
        steps: [signsInOn('ada-mini')],
        expect: (_, world) =>
          connectProcess(world, 'ada-mini').running !== null,
        next: [
          scene('says it is signed in there', {
            steps: saysSignedIn,
            see: [Locator.text('Ada-MacBook'), Locator.text('Ada-Mini')],
            next: [scene.child('tabs', withTwoComputers)],
          }),
        ],
      }),
    ],
  }),
];
