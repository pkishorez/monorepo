import { Act, Locator } from '@kestack/kabuki/fake';
import { appFolders, cloud, macbook } from '../../../../../../fakes/index.ts';
import {
  appPage,
  AWAY,
  button,
  computers,
  facts,
  onMacbook,
  openApp,
  press,
} from './places.ts';

const { role, text } = Locator;

export const todos = 'Todos';

export const habits = 'Habits';

const row = (app: string) => button(`${app} on ${macbook.name}`);

const ALONE = [...AWAY, facts.several];

export const addsTodos = computers.step('Adds Todos', {
  do: [press(`Add an App to ${macbook.name}`), press('Add Todos')],
  see: [row(todos)],
  unless: ALONE,
  gives: [facts.app(todos)],
});

export const addsHabits = computers.step('Adds Habits, from its folder', {
  about: 'A Local App, built on the Computer',
  do: [
    press(`Add an App to ${macbook.name}`),
    press('From a folder'),
    Act.click(role('option', { name: 'local-apps' })),
    Act.click(role('option', { name: 'Habits, habits' })),
    press('Add and build'),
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
    see: [text(`${app} opens here`)],
  });

export const goesHome = (app: string) =>
  openApp(app).step('Goes back to the Computers', {
    do: [press('Computers')],
    to: computers,
    see: [row(app)],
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

export const breaksBuild = appPage(habits).step(
  'Leaves a mistake in its code, and reloads',
  {
    do: [onMacbook(appFolders.do.BreakBuilds()), press('Reload')],
    see: [text('Build failed')],
    gives: [facts.broken],
  },
);

export const fixesBuild = appPage(habits).step(
  'Fixes the mistake, and reloads',
  {
    do: [onMacbook(appFolders.do.FixBuilds()), press('Reload')],
    see: [text('Build failed').absent()],
    ends: [facts.broken],
  },
);
