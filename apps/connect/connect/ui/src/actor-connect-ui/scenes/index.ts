import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import {
  cloud,
  cloudUi,
  codingAgents,
  macbook,
  net,
  studio,
} from '../../fakes/index.ts';
import { ConnectUi, ConnectUiView } from '../index.ts';

const scene = Scene.for(ConnectUi, { view: ConnectUiView });

const { label, role, text } = Locator;

const button = (name: string) => role('button', { name });

const press = (name: string) => Step.click(button(name));

const claude = { home: '/Users/ada/.claude' };

const onMacbook = codingAgents.do;

const giveCode = (code: string) => [
  press('Enter the code'),
  Step.type(label('Code'), code),
  press('Sign in'),
];

const adding = scene('Adds Todos', {
  steps: [press(`Add an App to ${macbook.name}`), press('Add Todos')],
  see: [button(`Todos on ${macbook.name}`)],
  next: [
    scene('Opens its settings', {
      steps: [press(`Todos on ${macbook.name}`)],
      see: [button('Open')],
      next: [
        scene('Removes it', {
          steps: [press(`Remove from ${macbook.name}`)],
          see: [button('Undo'), button(`Todos on ${macbook.name}`).absent()],
        }),
      ],
    }),
  ],
});

const removing = [
  Step.click(text('Stop this Computer')),
  press('Remove from Connect…'),
  press('Remove'),
];

const bringing = scene('Connects another Computer', {
  steps: [
    press('Connect another Computer'),
    Step.on(studio.machine, studio.power.do.TurnOn()),
    Step.click(text(`${studio.name} is here`)),
    press('Close'),
  ],
  see: [button(studio.name)],
  next: [
    scene('Stops it, and removes it', {
      steps: [press(studio.name), ...removing],
      see: [text('Connect another Computer'), button(studio.name).absent()],
      next: [
        scene('Removes the last one too', {
          steps: removing,
          see: [text('Bring your Computer')],
        }),
      ],
    }),
    scene('It goes away', {
      steps: [
        net.do.Cut({ host: studio.address }),
        net.do.Cut({ host: studio.launcher }),
      ],
      see: [text('1 of 2 online')],
    }),
  ],
});

const updating = scene('Finds an update', {
  steps: [
    cloud.do.PublishConnect(),
    press('Settings. Signed in as ada@kestack.test'),
    press('Check for updates'),
  ],
  see: [text('Update available')],
  next: [
    scene('Updates Connect', {
      steps: [press('Update')],
      see: [text('Up to date')],
    }),
  ],
});

const moving = scene('Gives Claude another home folder', {
  steps: [
    Step.click(text('Claude')),
    press('Home folder, ~/.claude'),
    Step.click(role('option', { name: '.claude-work, Claude' })),
  ],
  see: [button('Home folder, ~/.claude-work')],
});

export const scenes = [
  scene.opens('Connect is open', {
    about: 'Signed in as Ada, with one Computer and no App on it yet',
    see: [text(macbook.name)],
    expect: (_, world) => cloudUi.now(world).isReady,
    next: [adding, bringing, updating, moving],
  }),
  scene.opens('Connect is open, and Claude is signed out', {
    steps: [Step.on(macbook.machine, onMacbook.SignOut(claude))],
    see: [text(macbook.name)],
    next: [
      scene('Asks to sign in to Claude', {
        steps: [Step.click(text('Claude')), press('Sign in')],
        see: [text('Open Claude’s page')],
        next: [
          scene('Gives the code', {
            steps: giveCode('right'),
            see: [text('Usage')],
          }),
          scene('Gives a code that is refused', {
            steps: [
              Step.on(macbook.machine, onMacbook.RefuseCodes()),
              ...giveCode('wrong'),
            ],
            see: [text('That code was not accepted. Try again.')],
          }),
        ],
      }),
    ],
  }),
];
