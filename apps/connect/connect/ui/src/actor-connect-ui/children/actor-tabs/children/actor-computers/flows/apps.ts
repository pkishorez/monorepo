import { Act, Locator } from '@kestack/kabuki/fake';
import {
  ada,
  appFrames,
  CLOUD,
  cloud,
  downloads,
  localApps,
  macbook,
  net,
  serverDownloads,
} from '../../../../../../fakes/index.ts';
import {
  appPage,
  AWAY,
  button,
  computers,
  facts,
  goesBack,
  onMacbook,
  openApp,
  press,
} from './places.ts';

const { role, text } = Locator;

export const todos = 'Todos';

export const habits = 'Habits';

export const pulse = 'Pulse';

const row = (app: string) => button(`${app} on ${macbook.name}`);

const isOpen = (app: string) => [
  text(`${app} opens here`),
  role('status', { name: `Opening ${app}` }).absent(),
];

const ALONE = [...AWAY, facts.several];

export const addsTodos = computers.step('Adds Todos', {
  do: [press(`Add an App to ${macbook.name}`), press('Add Todos')],
  see: [row(todos)],
  unless: ALONE,
  gives: [facts.app(todos)],
});

const cloudLine = { host: new URL(CLOUD).host };

const inQueue = text('In queue');

const WAITING = 'changes that wait for Cloud';

export const changesWithNoCloud = computers.step(
  'Adds Todos and stars Opus, with no line to Cloud',
  {
    about: 'Both show at once, and wait',
    do: [
      net.do.Cut(cloudLine),
      press(`Add an App to ${macbook.name}`),
      press('Add Todos'),
      Act.waitFor(inQueue),
      Act.click(text('Favourite models')),
      press('Opus in Favourites'),
      Act.waitFor(inQueue),
      goesBack,
    ],
    to: computers,
    see: [row(todos), text('New chats use Opus'), inQueue],
    unless: [...ALONE, facts.noCloud, facts.signedOut],
    gives: [facts.app(todos), facts.noCloud, WAITING],
  },
);

export const changesAreSaved = computers.step('Cloud is back, and has both', {
  do: [net.do.Restore(cloudLine), Act.waitFor(inQueue.absent())],
  see: [row(todos), text('New chats use Opus')],
  needs: [WAITING],
  ends: [facts.noCloud, WAITING],
});

export const addsHabits = computers.step('Adds Habits, from its folder', {
  about: 'A Local App, built on the Computer',
  do: [
    press(`Add a Local App to ${macbook.name}`),
    press('From a folder'),
    Act.click(role('option', { name: 'local-apps' })),
    Act.click(role('option', { name: 'Habits, habits · Not added' })),
    Act.waitFor(text('Add this App?')),
    press('Add'),
  ],
  see: [row(habits)],
  unless: ALONE,
  gives: [facts.app(habits)],
});

export const looksAt = (app: string) =>
  computers.step(`Looks at ${app}`, {
    do: [Act.click(row(app))],
    to: appPage(app),
    see: [button('Open')],
    needs: [facts.app(app)],
    unless: ALONE,
  });

export const opens = (app: string) =>
  appPage(app).step('Opens it', {
    do: [press('Open')],
    to: openApp(app),
    see: isOpen(app),
    unless: [facts.crashing, facts.noScreen],
  });

export const goesHome = (app: string) =>
  openApp(app).step('Goes back to the Computers', {
    do: [press('Computers')],
    to: computers,
    see: [row(app)],
    unless: [facts.crashing, facts.noScreen],
  });

export const updatesTodos = appPage(todos).step(
  'Finds an update, and takes it',
  {
    do: [
      cloud.do.PublishApp({ id: 'todos' }),
      press('Check for updates'),
      Act.waitFor(text('Update available')),
      press('Update'),
    ],
    see: [text('Up to date')],
  },
);

export const todosIsUpToDate = appPage(todos).step('Todos was updated too', {
  do: [Act.waitFor(text('Up to date'))],
  see: [text('Update available').absent()],
});

export const removesAndUndoes = (app: string) =>
  appPage(app).step('Removes it, and takes it back', {
    do: [
      press(`Remove from ${macbook.name}`),
      Act.waitFor(row(app).absent()),
      press('Undo'),
    ],
    to: computers,
    see: [row(app)],
  });

export const findsPulse = computers.step(
  'An App is made in a terminal, and shows up',
  {
    about: 'What is in Connect’s own folder shows, added or not',
    do: [
      onMacbook(localApps.do.MakeApp()),
      press(`Settings. Signed in as ${ada.email}`),
      goesBack,
    ],
    see: [text('Not added'), button('Add Pulse')],
    unless: ALONE,
    gives: [facts.made],
  },
);

export const addsPulse = computers.step('Adds Pulse', {
  do: [press('Add Pulse')],
  see: [row(pulse), text('Running')],
  needs: [facts.made],
  gives: [facts.app(pulse)],
});

export const pulseIsHidden = computers.step('Sees no Pulse while away', {
  about: 'Only the Computer knows what is made there',
  do: [Act.waitFor(button('Add Pulse').absent())],
  needs: [facts.made, facts.noLine],
});

export const removesPulse = computers.step('Removes Pulse', {
  about: 'Its code is still there, so it stays in the list',
  do: [
    Act.hold(row(pulse)),
    Act.click(role('menuitem', { name: `Remove from ${macbook.name}` })),
  ],
  see: [row(pulse).absent(), text('Not added'), button('Add Pulse')],
  needs: [facts.app(pulse)],
  ends: [facts.app(pulse)],
});

export const breaksBuild = appPage(habits).step(
  'Leaves a mistake in its code, and reloads',
  {
    do: [onMacbook(localApps.do.BreakBuilds()), press('Reload')],
    see: [text('Build failed')],
    gives: [facts.broken],
  },
);

export const fixesBuild = appPage(habits).step(
  'Fixes the mistake, and reloads',
  {
    do: [onMacbook(localApps.do.FixBuilds()), press('Reload')],
    see: [text('Build failed').absent()],
    ends: [facts.broken],
  },
);

export const crashes = (app: string) =>
  openApp(app).step(`${app} crashes while it is open`, {
    do: [appFrames.do.CrashApps()],
    see: [text(`${app} opens here`).absent(), text('Error: No more milk')],
    unless: [facts.crashing],
    gives: [facts.crashing],
  });

export const opensAgain = (app: string, name: string) =>
  openApp(app).step('Opens it again', {
    do: [appFrames.do.MendApps(), press(name)],
    see: isOpen(app),
    needs: [facts.crashing],
    ends: [facts.crashing],
  });

export const addsWithNoScreen = computers.step(
  'Adds Todos, and its screen can’t be downloaded',
  {
    do: [
      downloads.do.BreakDownloads(),
      press(`Add an App to ${macbook.name}`),
      press('Add Todos'),
    ],
    see: [row(todos)],
    unless: ALONE,
    gives: [facts.app(todos), facts.noScreen],
  },
);

export const opensWithNoScreen = appPage(todos).step(
  'Opens it, and it says so',
  {
    do: [press('Open')],
    to: openApp(todos),
    see: [text('Couldn’t download Todos')],
    needs: [facts.noScreen],
  },
);

export const downloadsScreen = openApp(todos).step(
  'Tries again, and it opens',
  {
    do: [downloads.do.MendDownloads(), press('Try again')],
    see: isOpen(todos),
    needs: [facts.noScreen],
    ends: [facts.noScreen],
  },
);

export const addsWhatIsDamaged = computers.step(
  'Adds Todos, and it can’t be downloaded',
  {
    do: [
      onMacbook(serverDownloads.do.DamageDownloads()),
      press(`Add an App to ${macbook.name}`),
      press('Add Todos'),
    ],
    see: [row(todos), text('Download failed')],
    unless: ALONE,
    gives: [facts.app(todos), facts.noDownloads],
  },
);

export const arrivesAtLast = computers.step('It arrives at the next try', {
  do: [onMacbook(serverDownloads.do.LetDownloadsArrive())],
  see: [row(todos), text('Download failed').absent()],
  needs: [facts.app(todos), facts.noDownloads],
  ends: [facts.noDownloads],
});
