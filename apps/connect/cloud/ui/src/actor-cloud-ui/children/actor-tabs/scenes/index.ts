import { Locator, Scene } from '@kestack/kabuki/fake';
import {
  chooseOfTwo,
  openOnOne,
} from '../children/actor-open-app/scenes/index.ts';
import {
  withNoComputer as computersWithNone,
  withOneComputer as computersWithOne,
  withTwoComputers as computersWithTwo,
} from '../children/actor-computers/scenes/index.ts';
import { Tabs } from '../index.ts';

export { connectProcess } from '../children/actor-computers/scenes/index.ts';

const scene = Scene.for(Tabs);

const press = (name: string) => scene.click(Locator.role('button', { name }));

const onComputersTab = {
  steps: [press('Computers')],
  see: [Locator.role('heading', { name: 'Connect' })],
};

export const withNoComputer = [
  scene('presses Computers', {
    ...onComputersTab,
    next: [scene.child('computers', computersWithNone)],
  }),
];

export const withOneComputer = [
  scene('presses Computers', {
    ...onComputersTab,
    next: [scene.child('computers', computersWithOne)],
  }),
  scene('adds Todos, and opens it', {
    steps: [press('Add an App'), press('Add Todos'), press('Todos')],
    expect: ({ model }) => model.at._tag === 'OpenApp',
    see: [Locator.text('Nothing to do')],
    next: [
      scene.child('openApps', 'todos', openOnOne),
      scene('removes it, and deletes what it left on Ada-MacBook', {
        steps: [
          press('Todos'),
          press('Choose where it runs'),
          press('Remove Todos…'),
          press('Remove'),
          scene.click(Locator.text('Ada-MacBook')),
          press('Delete Todos’s data…'),
          press('Delete'),
        ],
        expect: ({ model, props }) =>
          model.at._tag === 'Computer' &&
          Object.values(props?.connections ?? {}).every(
            ({ seen }) => seen?.leftBehind.length === 0,
          ),
        see: [Locator.text('Data left here').absent()],
      }),
    ],
  }),
];

export const withTwoComputers = [
  scene('presses Computers', {
    ...onComputersTab,
    next: [scene.child('computers', computersWithTwo)],
  }),
  scene('runs Todos on both, and opens it', {
    steps: [
      press('Add an App'),
      press('Add Todos'),
      scene.click(Locator.role('switch', { name: 'Ada-MacBook' })),
      scene.click(Locator.role('switch', { name: 'Ada-Mini' })),
      press('Todos'),
    ],
    expect: ({ model }) => model.opened.join() === 'todos',
    see: [Locator.text('Nothing to do')],
    next: [
      scene('presses its tab again', {
        steps: [press('Todos')],
        expect: ({ model }) => model.isChoosing,
        see: [Locator.text('Show Todos from')],
        next: [scene.child('openApps', 'todos', chooseOfTwo)],
      }),
    ],
  }),
];
