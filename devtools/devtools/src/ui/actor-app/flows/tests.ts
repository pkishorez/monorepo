import { Act, Locator } from '@kestack/kabuki/fake';
import { workbenchServer } from '../../workbench/services/workbench-server/fake/index.js';
import {
  button,
  follow,
  inspector,
  link,
  press,
  scenario,
  tests,
  worktree,
} from './places.js';

const { role, text } = Locator;

const { FailScenario, PassScenario } = workbenchServer.do;

const onFakes = 'an app on fakes';

const playing = 'tests that play';

export const opensTests = worktree.step('Opens the tests of Connect', {
  do: [follow('Open the tests of connect, 1 failed, 1 passed, 1 not played')],
  to: tests,
  see: [button('Play all')],
  unless: [playing],
});

export const playsAll = tests.step('Plays them all', {
  do: [press('Play all')],
  see: [
    link('Open First time, Sign in as Ada…'),
    link('Open Sign out, Waiting…'),
    button('Stop'),
  ],
  unless: [playing],
  gives: [playing],
});

export const allPass = tests.step('They all pass', {
  do: [PassScenario(), PassScenario(), PassScenario()],
  see: [link('Open Sign out, Passed · 20 s'), button('Play all')],
  ends: [playing],
});

export const oneFails = tests.step('One fails, and the rest go on', {
  do: [FailScenario({ problem: 'Ada was not signed in.' })],
  see: [
    link('Open First time, Failed at “Sign in as Ada”'),
    link('Open Add an App, Sign in as Ada…'),
  ],
  needs: [playing],
  gives: ['a test that failed'],
});

export const readsWhy = tests.step('Reads why it failed', {
  do: [follow('Open First time, Failed at “Sign in as Ada”')],
  to: scenario,
  see: [text('Ada was not signed in.')],
  needs: ['a test that failed'],
});

export const opensPassed = tests.step('Opens one that passed', {
  do: [follow('Open First time, Passed · 32 s')],
  to: scenario,
  see: [role('heading', { name: 'Start Connect on a Computer' })],
  unless: [playing],
});

export const looksAtPictures = scenario.step('Looks at its pictures', {
  do: [
    press('Open picture 1 of step 1, Laptop'),
    Act.waitFor(text('Laptop · 1. Sign in as Ada')),
    press('Next'),
  ],
  see: [text('Laptop · 2. Start Connect on a Computer')],
});

export const playsFromHere = worktree.step('Plays the tests of Connect', {
  do: [press('Play the tests of connect')],
  see: [
    link('Open the tests of connect, Playing, 0 of 3 done'),
    link('Open cloud, Running · in use by tests'),
    link('Open ui-to-update, Running · started by a test'),
  ],
  unless: [playing],
  gives: [playing],
});

export const cannotStopCloud = worktree.step(
  'Stops an app they use, and is told why it can’t',
  {
    do: [press('Stop cloud')],
    see: [
      text('Tests are using cloud. Stop them first.'),
      link('Open cloud, Running · in use by tests'),
    ],
    needs: [playing],
    gives: ['a refusal to stop cloud'],
  },
);

export const stopsTests = worktree.step('Stops the tests from there', {
  do: [press('Stop tests')],
  see: [link('Open cloud, Running'), button('Play the tests of connect')],
  ends: [playing, 'a refusal to stop cloud'],
});

export const opensFlows = worktree.step('Opens the Flows of the app on fakes', {
  do: [
    follow(
      'Open the tests of connect, 1 failed, 1 passed, 1 not played · 1 on fakes',
    ),
    follow('Play the flows of ui · Browser 1'),
  ],
  to: inspector,
  see: [role('tab', { name: 'Play' }), button('Fills the cart')],
});

export const playsFlow = inspector.step('Plays one of its Flows', {
  do: [press('Fills the cart'), press('Play')],
  see: [text('Passed · 2 s')],
  needs: [onFakes],
});
