import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import { computersSeen } from '../../../../../shared/index.ts';
import { isReading, yourApps } from '../../../shared/index.ts';
import { scenes as appScenes } from '../children/actor-app/scenes/index.ts';
import { Computers } from '../index.ts';

const scene = Scene.for(Computers);

const ConnectProcess = Schema.Struct({
  running: Schema.NullOr(Schema.String),
  starts: Schema.Finite,
});

export const connectProcess = (
  world: { readonly [fake: string]: unknown },
  computer: string,
) =>
  Schema.decodeUnknownSync(ConnectProcess)(world[`${computer}.connectProcess`]);

const macbook = { host: '10.0.0.3' };

const press = (name: string) => scene.click(Locator.role('button', { name }));

const publish = (control: string, version: string) =>
  Scene.control('published', control, { version });

const versionIs = (
  page: Parameters<typeof yourApps>[0],
  app: string,
  version: string,
) => yourApps(page).find(({ id }) => id === app)?.version === version;

const addsTodos = [press('Add an App'), press('Add Todos')];

export const withNoComputer = [
  scene('a newer build of this page is out', {
    steps: [Scene.control('newBuild', 'PublishPage', {})],
    see: [Locator.text('A newer version of this page is ready')],
    next: [
      scene('reloads the page', {
        steps: [press('Reload page')],
        see: [Locator.text('A newer version of this page is ready').absent()],
      }),
    ],
  }),
  scene('adds Todos before any Computer', {
    steps: addsTodos,
    see: [Locator.text('Not on a Computer yet')],
  }),
  scene('Ada signs in on her Computer, and the Launcher starts Connect', {
    steps: [
      Scene.control('ada-macbook.signIn', 'SignInElsewhere', {
        email: 'ada@kestack.test',
        name: 'Ada',
      }),
    ],
    expect: (_, world) => connectProcess(world, 'ada-macbook').running !== null,
    see: [Locator.text('Your first Computer goes here')],
    next: [
      scene('says it is signed in there', {
        steps: [press('I’ve signed in there')],
        see: [Locator.text('Ada-MacBook')],
      }),
    ],
  }),
];

export const withOneComputer = [
  scene('adds Todos, and it runs on the only Computer', {
    steps: addsTodos,
    expect: (page) => yourApps(page).length === 1,
    see: [Locator.text('On Ada-MacBook')],
    next: [
      scene('removes Todos', {
        steps: [
          press('TodosOn Ada-MacBook'),
          press('Remove Todos…'),
          press('Remove'),
        ],
        expect: (page) =>
          yourApps(page).length === 0 &&
          computersSeen(page).every(({ apps }) => apps.length === 0),
        see: [Locator.text('Add an App, then choose which Computers run it.')],
      }),
      scene(
        'Ada-MacBook drops off the network, and Todos is turned off there',
        {
          steps: [
            Scene.control('net', 'Cut', macbook),
            scene.click(Locator.text('Ada-MacBook')),
            scene.click(Locator.role('switch', { name: 'Todos' })),
          ],
          see: [
            Locator.text('Saved. Ada-MacBook will get this when it’s back.'),
          ],
          next: [
            scene('Ada-MacBook comes back, and hears of it', {
              steps: [Scene.control('net', 'Restore', macbook)],
              expect: ({ props }) =>
                Object.values(props?.connections ?? {}).some(
                  ({ seen }) => seen?.apps[0]?.status._tag === 'Stopped',
                ),
              see: [
                Locator.text(
                  'Saved. Ada-MacBook will get this when it’s back.',
                ).absent(),
              ],
            }),
          ],
        },
      ),
      scene('Cloud publishes Todos 0.0.2, and presses Reload', {
        steps: [publish('PublishTodos', '0.0.2'), press('Reload')],
        see: [
          Locator.text('Todos 0.0.2 is ready'),
          Locator.role('button', { name: 'Update everything' }).absent(),
        ],
        next: [
          scene('updates Todos', {
            steps: [press('Update Todos')],
            expect: (page) => versionIs(page, 'todos', '0.0.2'),
            see: [Locator.text('Todos 0.0.2 is ready').absent()],
          }),
          scene('Cloud goes away, and updates Todos', {
            about: 'What Cloud said is beside the button that was pressed.',
            steps: [
              Scene.control('net', 'Cut', { host: 'cloud.test' }),
              press('Update Todos'),
            ],
            expect: (page) =>
              page.model.notUpdated?.app === 'todos' &&
              versionIs(page, 'todos', '0.0.1'),
            see: [Locator.text('Cloud can’t be reached')],
          }),
          scene('adds Notes, and it and Connect get newer versions', {
            steps: [
              press('Add an App'),
              press('Add Notes'),
              publish('PublishNotes', '0.0.2'),
              publish('PublishNotes', '0.0.3'),
              publish('PublishConnect', '9.0.0'),
              press('Reload'),
            ],
            see: [
              Locator.text('3 updates ready'),
              Locator.text('Connect 9.0.0'),
              Locator.text('Notes 0.0.3'),
            ],
            next: [
              scene('updates Notes alone', {
                steps: [press('Update Notes')],
                expect: (page) =>
                  versionIs(page, 'notes', '0.0.3') &&
                  versionIs(page, 'todos', '0.0.1'),
                see: [Locator.text('2 updates ready')],
              }),
              scene('updates everything', {
                steps: [press('Update everything')],
                expect: (page) =>
                  versionIs(page, 'notes', '0.0.3') &&
                  versionIs(page, 'todos', '0.0.2'),
                see: [Locator.text('Connect 9.0.0').absent()],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  scene('opens Ada-MacBook', {
    steps: [scene.click(Locator.text('Ada-MacBook'))],
    see: [
      Locator.text('Runs these Apps'),
      Locator.role('button', { name: 'Stop this Computer' }),
    ],
    next: [
      scene('stops it', {
        steps: [press('Stop this Computer')],
        see: [Locator.text('You stopped this Computer. Nothing runs on it.')],
        next: [
          scene('starts it again', {
            steps: [press('Start')],
            see: [Locator.role('button', { name: 'Stop this Computer' })],
          }),
          scene('removes it', {
            steps: [press('Remove Ada-MacBook…'), press('Remove')],
            expect: (page) => computersSeen(page).length === 0,
            see: [Locator.text('Your first Computer goes here')],
          }),
        ],
      }),
      scene('goes back', {
        steps: [press('Back to Computers')],
        expect: ({ props }) => props?.at._tag === 'Computers',
      }),
    ],
  }),
  scene('Cloud goes away, and presses Reload', {
    steps: [
      Scene.control('net', 'Cut', { host: 'cloud.test' }),
      press('Reload'),
    ],
    see: [Locator.role('alert'), Locator.text('Ada-MacBook')],
    next: [
      scene('Cloud comes back, and presses Reload again', {
        steps: [
          Scene.control('net', 'Restore', { host: 'cloud.test' }),
          press('Reload'),
        ],
        see: [Locator.role('alert').absent(), Locator.text('Ada-MacBook')],
      }),
      scene('adds Todos, and nothing changes', {
        steps: addsTodos,
        expect: (page) =>
          page.model.refused !== null && yourApps(page).length === 0,
        see: [Locator.text('Add an App, then choose which Computers run it.')],
      }),
    ],
  }),
];

export const withTwoComputers = [
  scene('adds Todos, and its page opens to choose where it runs', {
    steps: addsTodos,
    expect: ({ props }) => props?.at._tag === 'App',
    see: [Locator.role('heading', { name: 'Todos' }), Locator.text('Runs on')],
    next: [
      scene.child('app', 'todos', appScenes),
      scene('turns it on on Ada-Mini and goes straight back', {
        steps: [
          scene.click(Locator.role('switch', { name: 'Ada-Mini' })),
          press('Back to Computers'),
        ],
        expect: ({ props }) => props?.at._tag === 'Computers',
        see: [Locator.text('On Ada-Mini')],
        next: [
          scene('presses Reload, and it is still on', {
            steps: [press('Reload')],
            expect: (page) => !isReading(page),
            see: [Locator.text('On Ada-Mini')],
          }),
        ],
      }),
    ],
  }),
  scene('opens the settings', {
    steps: [
      press('Accounts. Signed in as ada@kestack.test'),
      scene.click(Locator.role('menuitem', { name: 'Settings' })),
    ],
    expect: ({ props }) => props?.at._tag === 'Settings',
    see: [
      Locator.role('heading', { name: 'Appearance' }),
      Locator.role('button', { name: 'Theme' }),
    ],
    next: [
      scene('goes back from them', {
        steps: [press('Back to Computers')],
        expect: ({ props }) => props?.at._tag === 'Computers',
      }),
    ],
  }),
];
