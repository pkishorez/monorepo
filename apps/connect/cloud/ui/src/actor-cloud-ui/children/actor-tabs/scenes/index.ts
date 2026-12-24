import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import {
  filesOnDevice,
  openOnOne,
  tryOnOne,
  tryOnTwo,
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

const Back = Schema.Struct({ waiting: Schema.Array(Schema.Int) });

const isBackWanted = (world: { readonly [fake: string]: unknown }) =>
  Schema.decodeUnknownSync(Back)(world['back']).waiting.length > 0;

const removesNotes = [press('Notes'), press('Remove Notes…'), press('Remove')];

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
    expect: ({ model, props }) =>
      model.at._tag === 'OpenApp' &&
      Object.values(props?.connections ?? {}).some(({ seen }) =>
        seen?.apps.some(({ status }) => status._tag === 'Running'),
      ),
    next: [
      scene.child('openApps', 'todos', openOnOne),
      scene('removes it, and deletes what it left on Ada-MacBook', {
        steps: [
          press('Todos'),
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
  scene('adds Notes, and opens it', {
    about: 'Notes tries everything Connect offers an App.',
    steps: [press('Add an App'), press('Add Notes'), press('Notes')],
    see: [Locator.text('Ada-MacBook: here'), Locator.text('Covered: 0 0 0 0')],
    next: [
      scene('presses Back on the phone', {
        steps: [Scene.control('back', 'PressBack', {})],
        expect: ({ model }) => model.at._tag === 'Computers',
      }),
      scene.child('openApps', 'notes', tryOnOne),
      scene('fills the screen, and another tab is shown', {
        about: 'Only the App on the screen can hold Back.',
        steps: [
          press('Fill the screen'),
          scene.send({ _tag: 'Went', to: { _tag: 'Computers' } }),
        ],
        expect: (_, world) => !isBackWanted(world),
      }),
      scene('keeps the video', {
        steps: [press('Keep the video from Ada-MacBook')],
        expect: (_, world) => filesOnDevice(world) === 1,
        see: [Locator.text('First video: On this device')],
        next: [
          scene('removes Notes, and its video leaves this device', {
            steps: removesNotes,
            expect: (_, world) => filesOnDevice(world) === 0,
          }),
          scene('Cloud goes away, and removes Notes', {
            about: 'Nothing was removed, so the video stays.',
            steps: [
              Scene.control('net', 'Cut', { host: 'cloud.test' }),
              ...removesNotes,
            ],
            expect: (_, world) => filesOnDevice(world) === 1,
            see: [Locator.text('That didn’t work: Cloud can’t be reached')],
          }),
        ],
      }),
      scene('updates Notes while its new screens can’t be downloaded', {
        steps: [
          Scene.control('appCode', 'TakeAppCodeAway', {}),
          Scene.control('published', 'PublishNotes', { version: '0.0.2' }),
          press('Computers'),
          press('Reload'),
          press('Update Notes'),
          press('Notes'),
        ],
        see: [Locator.text('Couldn’t show Notes')],
        next: [
          scene('they can be downloaded, and tries again', {
            steps: [
              Scene.control('appCode', 'GiveAppCodeBack', {}),
              press('Try again'),
            ],
            see: [Locator.role('heading', { name: 'Notes' })],
          }),
        ],
      }),
      scene('a home bar covers the bottom of the phone', {
        steps: [
          Scene.control('screenEdges', 'CoverEdges', {
            top: 0,
            right: 0,
            bottom: 34,
            left: 0,
          }),
        ],
        see: [Locator.text('Covered: 0 0 34 0')],
      }),
    ],
  }),
];

export const withTwoComputers = [
  scene('presses Computers', {
    ...onComputersTab,
    next: [scene.child('computers', computersWithTwo)],
  }),
  scene('runs Notes on both, and opens it', {
    steps: [
      press('Add an App'),
      press('Add Notes'),
      scene.click(Locator.role('switch', { name: 'Ada-MacBook' })),
      scene.click(Locator.role('switch', { name: 'Ada-Mini' })),
      press('Notes'),
    ],
    expect: ({ model }) => model.opened.join() === 'notes',
    see: [Locator.text('Ada-MacBook: here'), Locator.text('Ada-Mini: here')],
    next: [
      scene.child('openApps', 'notes', tryOnTwo),
      scene('presses its tab again', {
        steps: [press('Notes')],
        expect: ({ model }) => model.at._tag === 'App',
        see: [Locator.text('Runs on')],
      }),
    ],
  }),
];
