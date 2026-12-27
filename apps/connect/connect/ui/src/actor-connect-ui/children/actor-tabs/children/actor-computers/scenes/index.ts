import { Schema } from 'effect';
import { Locator, Scene } from '@kestack/kabuki/fake';
import { computersSeen } from '../../../../../shared/index.ts';
import type { Connections } from '../../../../../shared/index.ts';
import { allApps, isReading, yourApps } from '../../../shared/index.ts';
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

const publish = (control: string) => Scene.control('published', control, {});

interface Page {
  readonly props?: { readonly connections: Connections } | undefined;
}

const runsNow = (page: Parameters<typeof allApps>[0] & Page, app: string) =>
  allApps(page).some(
    ({ id, server }) =>
      id === app &&
      Object.values(page.props?.connections.computers ?? {}).some(({ seen }) =>
        seen?.apps.some(
          (one) =>
            one.id === app &&
            one.server === server &&
            one.status._tag === 'Running',
        ),
      ),
  );

const addsTodos = [press('Add an App'), press('Add Todos')];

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
        see: [Locator.text('Add one, and it runs on your own Computer.')],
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
                Object.values(props?.connections.computers ?? {}).some(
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
      scene('Todos is published again, and presses Reload', {
        about: 'Nothing changes until Update is pressed.',
        steps: [publish('PublishTodos'), press('Reload')],
        see: [
          Locator.text('Update available'),
          Locator.text('New: Todos. Todos will restart.'),
        ],
        next: [
          scene('updates, and the new Todos runs', {
            steps: [press('Update')],
            expect: (page, world) =>
              runsNow(page, 'todos') &&
              connectProcess(world, 'ada-macbook').starts === 1,
            see: [Locator.text('Update available').absent()],
          }),
          scene('Cloud goes away, and updates', {
            about: 'What Cloud said is beside the button that was pressed.',
            steps: [
              Scene.control('net', 'Cut', { host: 'cloud.test' }),
              press('Update'),
            ],
            expect: ({ model }) => model.notUpdated !== null,
            see: [
              Locator.text('Update available'),
              Locator.text('Cloud can’t be reached'),
            ],
          }),
          scene('Connect is published too, and presses Reload', {
            steps: [publish('PublishConnect'), press('Reload')],
            see: [
              Locator.text(
                'New: Connect and Todos. Connect and Todos will restart.',
              ),
            ],
            next: [
              scene('updates', {
                about:
                  'These screens only talk to the Connect they came with. For real the page now reloads into the new ones.',
                steps: [press('Update')],
                see: [
                  Locator.text('Waiting to update'),
                  Locator.text('Update available').absent(),
                ],
              }),
            ],
          }),
        ],
      }),
      scene('Notes, which it has not added, is published again', {
        about: 'An update is only offered for what the User has.',
        steps: [publish('PublishNotes'), press('Reload')],
        expect: (page) => !isReading(page) && page.state._tag === 'Still',
        see: [Locator.text('Update available').absent()],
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
      scene('adds Todos there, stops it, and removes it', {
        steps: [
          press('Add an App'),
          press('Add Todos'),
          scene.click(Locator.role('switch', { name: 'TodosRunning' })),
          press('Remove Todos…'),
          press('Remove'),
        ],
        expect: (page) => yourApps(page).length === 0,
        see: [
          Locator.text('Data left here'),
          Locator.role('button', { name: 'Add an App' }),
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
        see: [Locator.text('Add one, and it runs on your own Computer.')],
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
