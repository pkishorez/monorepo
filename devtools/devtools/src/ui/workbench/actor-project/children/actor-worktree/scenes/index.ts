import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { browserScenes } from '../children/actor-app-browser/scenes/index.js';
import { instanceScenes } from '../children/actor-app-instance/scenes/index.js';
import { testsScenes } from '../children/actor-tests/scenes/index.js';
import { Worktree } from '../index.js';

const scene = Scene.for(Worktree);

const button = (name: string) => Locator.role('button', { name });
const link = (name: string) => Locator.role('link', { name });

const LAUNCHER = 'connect-launcher-1.feat-workbench.monorepo';

const program = (app: string) =>
  Step.control('devtoolsServer', 'OpenSession', {
    name: `${app}.${LAUNCHER}`,
    app,
    kind: 'Program',
  });

const watch = link('Watch Browser 1, At /chats');

export const worktreeScenes = [
  scene('stops everything', {
    steps: [Step.click(button('Stop all'))],
    see: [button('Start all'), link('Open cloud, Stopped')],
    next: [
      scene('starts Connect without auth', {
        steps: [Step.click(button('Start all of connect'))],
        see: [
          link('Open cloud, Running'),
          link('Open auth, Stopped · fake · cloud, ui and launcher need this'),
          button('Start the rest'),
        ],
      }),
    ],
  }),
  scene('adds one more launcher', {
    steps: [Step.click(button('Add launcher'))],
    see: [link('Open launcher 3, Running')],
  }),
  scene('starts a launcher whose build takes a while', {
    steps: [
      Step.control('workbenchServer', 'HoldBuilds', {}),
      Step.click(button('Start launcher 2')),
    ],
    see: [link('Open launcher 2, Starting…')],
    next: [
      scene('the build finishes', {
        steps: [Step.control('workbenchServer', 'FinishBuilds', {})],
        see: [link('Open launcher 2, Running')],
      }),
    ],
  }),
  scene('deletes a launcher', {
    steps: [
      Step.click(button('More for launcher 2')),
      Step.click(Locator.role('menuitem', { name: 'Delete…' })),
      Step.click(button('Delete launcher 2')),
    ],
    see: [Locator.text('1 of 1 running')],
  }),
  scene('the cloud stops by itself', {
    steps: [
      Step.control('workbenchServer', 'Crash', {
        id: 'monorepo/feat-workbench/connect-cloud',
      }),
    ],
    see: [
      link('Open cloud, Failed · ui and launcher need this'),
      button('Try again cloud'),
    ],
  }),
  scene('a mistake is saved in its workbench.ts', {
    steps: [
      Step.control('workbenchServer', 'BreakWorkbench', {
        project: 'monorepo',
        worktree: 'feat-workbench',
      }),
      scene.send({ _tag: 'CheckedAgain' }),
    ],
    see: [
      Locator.text('Couldn’t read its workbench.ts.'),
      button('Check again'),
    ],
  }),
  scene('opens a launcher whose programs dial DevTools', {
    steps: [
      program('launcher'),
      program('connect-server'),
      Step.click(link('Open launcher 1, Running')),
    ],
    see: [
      link('Inspect launcher, program, connected'),
      link('Inspect connect-server, program, connected'),
      button('connect-server, program, 1 open'),
    ],
    next: [
      scene('the connection of one drops', {
        steps: [
          Step.control('devtoolsServer', 'LoseSession', {
            name: `connect-server.${LAUNCHER}`,
          }),
        ],
        see: [link('Inspect connect-server, program, reconnecting')],
      }),
      scene('inspects its server beside it', {
        steps: [Step.click(link('Inspect connect-server, program, connected'))],
        see: [
          Locator.role('heading', { name: 'connect-server' }),
          Locator.role('tab', { name: 'Console' }),
        ],
      }),
    ],
  }),
  scene('plays the tests of connect', {
    steps: [Step.click(button('Play the tests of connect'))],
    see: [
      link('Open the tests of connect, Playing, 0 of 3 done'),
      link('Open cloud, Running · in use by tests'),
      link('Open ui-to-update, Running · started by a test'),
    ],
    next: [
      scene('stops an app they use, and is told why it can’t', {
        steps: [Step.click(button('Stop cloud'))],
        see: [
          Locator.text('Tests are using cloud. Stop them first.'),
          link('Open cloud, Running · in use by tests'),
        ],
        next: [
          scene('stops the tests from there', {
            steps: [Step.click(button('Stop tests'))],
            see: [
              link('Open cloud, Running'),
              button('Play the tests of connect'),
            ],
          }),
        ],
      }),
      scene('stops one of their browsers, and is told why it can’t', {
        steps: [Step.click(button('Stop Browser 2'))],
        see: [Locator.text('Tests are using Browser 2. Stop them first.')],
      }),
      scene('stops them', {
        steps: [Step.click(button('Stop the tests'))],
        see: [button('Play the tests of connect')],
      }),
    ],
  }),
  scene('builds and restarts the web app', {
    steps: [
      Step.click(button('More for ui')),
      Step.click(Locator.role('menuitem', { name: 'Build and restart' })),
    ],
    see: [link('Open ui, Running')],
  }),
  scene('opens the tests of connect', {
    steps: [
      Step.click(
        link('Open the tests of connect, 1 failed, 1 passed, 1 not played'),
      ),
    ],
    see: [button('Play all')],
    next: [scene.route('Tests', testsScenes)],
  }),
  scene('the web app opens on fakes, and all its Scenes are played', {
    steps: [
      Step.control('devtoolsServer', 'OpenSession', {
        name: 'browser-1.connect-ui.feat-workbench.monorepo',
        app: 'connect',
        isOnFakes: true,
      }),
      Step.click(
        link(
          'Open the tests of connect, 1 failed, 1 passed, 1 not played · 1 on fakes',
        ),
      ),
      Step.click(link('Play the Scenes and Moves of ui · Browser 1')),
      Step.click(button('Play all')),
    ],
    see: [button('The cart is emptied'), Locator.text('2 passed')],
  }),
  scene('opens auth', {
    steps: [Step.click(link('Open auth, Running · fake'))],
    next: [scene.route('Instance', instanceScenes)],
  }),
  scene('opens the web app', {
    steps: [Step.click(link('Open ui, Running'))],
    see: [button('Open a browser')],
    next: [
      scene('opens one more browser from its page', {
        steps: [Step.click(button('Open a browser'))],
        see: [link('Open in Chrome'), link('Watch Browser 2, At /chats')],
      }),
      scene('opens Safari from its page', {
        steps: [Step.click(button('Open Safari'))],
        see: [
          Locator.role('heading', { name: 'Safari 2' }),
          link('Watch Safari 2, At /chats'),
        ],
      }),
    ],
  }),
  scene('watches the browser of the web app', {
    steps: [Step.click(watch)],
    see: [link('Open in Chrome')],
    next: [
      scene.route('Browser', browserScenes),
      scene('stops it while watching', {
        steps: [Step.click(button('Stop browser'))],
        see: [link('Open ui, Running')],
      }),
    ],
  }),
  scene('stops the browser of the web app', {
    steps: [Step.click(button('Stop Browser 1'))],
    see: [link('Open ui, Running')],
  }),
  scene('opens a second browser before Chrome is downloaded', {
    steps: [
      Step.control('workbenchServer', 'HoldDownload', {}),
      Step.click(button('Open a browser on ui')),
    ],
    see: [link('Watch Browser 2, Downloading Chrome, once…')],
    next: [
      scene('the download finishes', {
        steps: [Step.control('workbenchServer', 'FinishDownload', {})],
        see: [button('Stop Browser 2')],
      }),
    ],
  }),
];
