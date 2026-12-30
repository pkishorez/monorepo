import { Locator, Move, Step } from '@kestack/kabuki/fake';
import {
  ada,
  cloud,
  CLOUD,
  CLOUD_FROM_COMPUTERS,
  codingAgents,
  macbook,
  net,
  signIn,
  studio,
} from '../../fakes/index.ts';
import { moves as agentsMoves } from '../children/actor-tabs/children/actor-computers/children/actor-computer/children/actor-agents/moves/index.ts';
import { moves as tabsMoves } from '../children/actor-tabs/moves/index.ts';
import { ConnectUi } from '../index.ts';
import { computersSeen } from '../shared/index.ts';

const { label, role, text } = Locator;

const press = (name: string) => Step.click(role('button', { name }));

const look = Step.gap(1.2);

const watch = Step.gap(2.5);

const CLAUDE = '/Users/ada/.claude';

const cloudLines = [CLOUD, CLOUD_FROM_COMPUTERS].map((url) => ({
  host: new URL(url).hostname,
}));

const macbookLines = [macbook.address, macbook.launcher].map((host) => ({
  host,
}));

const cut = (lines: typeof cloudLines) => lines.map((line) => net.do.Cut(line));

const mend = (lines: typeof cloudLines) =>
  lines.map((line) => net.do.Restore(line));

const home = [...mend([...cloudLines, ...macbookLines]), press('Computers')];

const studioStops = Step.on(studio.machine, studio.power.do.TurnOff());

const studioRuns = [
  Step.on(studio.machine, signIn.do.SignInElsewhere(ada)),
  Step.on(studio.machine, studio.power.do.TurnOn()),
];

const addTodos = (computer: string) => [
  press(`Add an App to ${computer}`),
  look,
  press('Add Todos'),
  look,
];

const settings = (email: string) => [
  press(`Settings. Signed in as ${email}`),
  look,
];

const removeComputer = [
  Step.click(text('Stop this Computer')),
  look,
  press('Remove from Connect…'),
  look,
  press('Remove'),
  watch,
];

const flows = Move.for(ConnectUi, (self) => {
  if (self._tag !== 'Open') return [];
  const { model, data, props } = self.children.tabs;
  if (model.at._tag !== 'Computers')
    return [
      Move.make('Goes to Computers', [press('Computers')], {
        about: 'The longer ones start there',
      }),
    ];
  const { email } = props.account;
  const seen = computersSeen({ data });
  const mine = seen.find(({ name }) => name === macbook.name);
  const isAlone = seen.length === 1 && mine !== undefined;
  const hasTodos = mine?.apps.some(({ id }) => id === 'todos') ?? false;
  const toMacbook = isAlone ? home : [...home, look, press(macbook.name)];

  return [
    (isAlone || seen.length === 0) &&
      Move.make(
        'Brings a first Computer, and opens an App on it',
        [
          ...home,
          studioStops,
          look,
          ...(isAlone ? removeComputer : []),
          ...studioRuns,
          ...addTodos(studio.name),
          press(`Todos on ${studio.name}`),
          look,
          press('Open'),
          watch,
          press('Computers'),
        ],
        { about: `Starts with none, so it lets ${macbook.name} go first` },
      ),
    isAlone &&
      Move.make(
        'Brings a second Computer, and removes it',
        [
          ...home,
          studioStops,
          look,
          press('Connect another Computer'),
          watch,
          ...studioRuns,
          Step.click(text(`${studio.name} is here`)),
          watch,
          press('Close'),
          look,
          press(studio.name),
          look,
          ...removeComputer,
        ],
        { about: 'It shows up by itself, and leaves the list again' },
      ),
    mine !== undefined &&
      !hasTodos &&
      Move.make('Adds Todos, and opens it', [
        ...toMacbook,
        look,
        ...addTodos(macbook.name),
        press(`Todos on ${macbook.name}`),
        look,
        press('Open'),
        watch,
        press('Computers'),
      ]),
    mine !== undefined &&
      hasTodos &&
      Move.make('Removes Todos, and takes it back', [
        ...toMacbook,
        look,
        press(`Todos on ${macbook.name}`),
        look,
        press(`Remove from ${macbook.name}`),
        watch,
        press('Undo'),
        watch,
      ]),
    mine !== undefined &&
      hasTodos &&
      Move.make(
        'Todos gets an update, and is updated',
        [
          ...toMacbook,
          look,
          cloud.do.PublishApp({ id: 'todos' }),
          press(`Todos on ${macbook.name}`),
          look,
          press('Check for updates'),
          look,
          press('Update'),
          watch,
          press('Computers'),
        ],
        { about: 'Published, found, and moved to its newest' },
      ),
    seen.length > 0 &&
      Move.make(
        'Connect gets an update, and is updated',
        [
          ...home,
          look,
          cloud.do.PublishConnect(),
          ...settings(email),
          press('Check for updates'),
          look,
          press('Update'),
          watch,
          press('Computers'),
        ],
        { about: 'Published, found in Settings, and moved to its newest' },
      ),
    mine !== undefined &&
      Move.make(
        'Claude is signed out, and you sign in again',
        [
          Step.on(macbook.machine, codingAgents.do.AcceptCodes()),
          Step.on(macbook.machine, codingAgents.do.SignOut({ home: CLAUDE })),
          ...toMacbook,
          look,
          Step.click(text('Claude')),
          look,
          press('Sign in'),
          watch,
          press('Enter the code'),
          look,
          Step.type(label('Code'), 'right'),
          look,
          press('Sign in'),
          watch,
          press('Computers'),
        ],
        { about: 'With a link and a code, all from Connect' },
      ),
    mine !== undefined &&
      Move.make(
        `${macbook.name} goes away, and comes back`,
        [
          ...toMacbook,
          look,
          ...cut(macbookLines),
          watch,
          watch,
          ...mend(macbookLines),
        ],
        { about: 'What was known stays on the screen meanwhile' },
      ),
    Move.make(
      'Cloud can’t be reached, and then it can',
      [
        ...home,
        ...settings(email),
        ...cut(cloudLines),
        press('Check for updates'),
        watch,
        ...mend(cloudLines),
        press('Check for updates'),
        watch,
        press('Computers'),
      ],
      { about: 'It says so in Settings, and nothing else is lost' },
    ),
    Move.make(
      'Changes the theme, and how much moves',
      [
        ...home,
        ...settings(email),
        press('Theme'),
        look,
        Step.click(text('Paper')),
        watch,
        press('Theme'),
        look,
        Step.click(text('Dark')),
        look,
        Step.click(role('switch', { name: 'Reduce motion' })),
        watch,
        Step.click(role('switch', { name: 'Reduce motion' })),
        look,
        press('Computers'),
      ],
      { about: 'Each is kept on this device' },
    ),
  ];
});

export const moves = [flows, ...tabsMoves, ...agentsMoves];
