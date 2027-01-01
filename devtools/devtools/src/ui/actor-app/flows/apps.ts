import { Act, Locator } from '@kestack/kabuki/fake';
import { workbenchServer } from '../../workbench/services/workbench-server/fake/index.js';
import {
  button,
  follow,
  flowsPage,
  instance,
  link,
  pick,
  press,
  worktree,
} from './places.js';

const { label, role, text } = Locator;

const { Crash, FinishBuilds, HoldBuilds } = workbenchServer.do;

const facts = {
  stopped: 'all apps stopped',
  building: 'a build that takes a while',
  crashed: 'a cloud that crashed',
  google: 'the real Google, taken elsewhere',
  asksSecrets: 'a question for secrets',
};

export const stopsAll = worktree.step('Stops everything', {
  do: [press('Stop all')],
  see: [button('Start all'), link('Open cloud, Stopped')],
  gives: [facts.stopped],
});

export const startsConnect = worktree.step('Starts Connect, without auth', {
  do: [press('Start all of connect')],
  see: [
    link('Open cloud, Running'),
    link('Open auth, Stopped · fake · cloud, ui and launcher need this'),
    button('Start the rest'),
  ],
  ends: [facts.stopped],
});

export const addsLauncher = worktree.step('Adds one more launcher', {
  do: [press('Add launcher')],
  see: [link('Open launcher 3, Running')],
});

export const deletesLauncher = worktree.step('Deletes a launcher', {
  do: [...pick('More for launcher 2', 'Delete…'), press('Delete launcher 2')],
  see: [link('Open launcher 2, Stopped').absent()],
});

export const startsSlowly = worktree.step('Starts a launcher, and it builds', {
  do: [HoldBuilds(), press('Start launcher 2')],
  see: [link('Open launcher 2, Starting…')],
  gives: [facts.building],
});

export const isBuilt = worktree.step('The build finishes', {
  do: [FinishBuilds()],
  see: [link('Open launcher 2, Running')],
  ends: [facts.building],
});

export const cloudCrashes = worktree.step('The cloud stops by itself', {
  do: [Crash({ id: 'monorepo/feat-workbench/connect-cloud' })],
  see: [link('Open cloud, Failed · ui and launcher need this')],
  gives: [facts.crashed],
});

export const triesCloudAgain = worktree.step('Starts it again', {
  do: [press('Try again cloud')],
  see: [link('Open cloud, Running')],
  ends: [facts.crashed],
});

export const opensAuth = worktree.step('Opens auth', {
  do: [follow('Open auth, Running · fake')],
  to: instance,
  see: [button('Stop'), role('radio', { name: 'google' })],
});

export const choosesGoogle = instance.step(
  'Runs it with the real Google, and gives its secrets',
  {
    do: [
      Act.click(role('radio', { name: 'google' })),
      Act.type(label('GOOGLE_CLIENT_ID'), 'an id'),
      Act.type(label('GOOGLE_CLIENT_SECRET'), 'a secret'),
      press('Save and start'),
    ],
    see: [text('Already running in another worktree')],
    gives: [facts.google],
  },
);

export const takesItOver = instance.step('Stops it there, and starts it here', {
  do: [press('Stop it there, start it here')],
  see: [link('Open auth, Running · google')],
  ends: [facts.google],
});

export const opensLauncher = worktree.step('Opens the launcher', {
  do: [follow('Open launcher 1, Running')],
  to: instance,
  see: [
    link('Flows of launcher, program, connected'),
    link('Flows of connect-server, program, connected'),
  ],
});

export const looksIntoServer = instance.step('Looks into its Connect server', {
  do: [follow('Flows of connect-server, program, connected')],
  to: flowsPage,
  see: [
    role('heading', { name: 'connect-server' }),
    text('No flows here. Only an app that runs on its fakes has them.'),
  ],
});
