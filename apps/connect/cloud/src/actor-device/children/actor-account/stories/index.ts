import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { stories as pageStories } from '../children/actor-plugin-page/stories/index.ts';
import {
  checkingStories as versionChecking,
  stories as versionStories,
} from '../children/actor-version/stories/index.ts';
import { Account } from '../index.ts';
import {
  type Change,
  computerRowsOf,
  currentTabOf,
  pluginVersionsOf,
  pluginTabsOf,
  settingsTabOf,
  standingOf,
  yoursOf,
} from '../logic/shared/index.ts';

const story = Story.for(Account);

type Seen = Instance<typeof Account>;
type Connected = Extract<Seen, { readonly _tag: 'Connected' }>;

const ADA = 'ada@kestack.test';
const MACBOOK = 'ada-macbook';
const UNREACHABLE =
  'Could not reach Cloud at https://connect.fake. Check your connection.';

const connect = (name: string) =>
  Story.control('computers', 'ConnectComputer', { email: ADA, name });

const stop = (name: string) =>
  Story.control('computers', 'StopComputer', { email: ADA, name });

const cloud = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('computers', 'SetCloud', { cloud: state });

const pace = (state: 'quick' | 'held') =>
  Story.control('computers', 'SetPace', { pace: state });

const pageHost = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('pages', 'SetPageHost', { host: state });

const giveYours = (name: string, title: string, about: string) =>
  Story.control('computers', 'GiveYours', { email: ADA, name, title, about });

const report = (
  plugin: string,
  status: 'Preparing' | 'Starting' | 'Ready' | 'Failed' | 'Stopped',
  line: string | null = null,
) =>
  Story.control('computers', 'ReportStatus', {
    email: ADA,
    computer: MACBOOK,
    plugin,
    status,
    line,
  });

const chosen = (change: Change) => story.send({ _tag: 'ChangeChosen', change });

const at = (plugin: string, computer = MACBOOK) => ({ computer, plugin });

const turnOn = (plugin: string, runner: 'process' | 'docker' = 'process') =>
  chosen({ _tag: 'TurnOn', ...at(plugin), runner });

const tab = (id: string) => story.send({ _tag: 'TabChosen', tab: id });

const onboarding = (account: Seen) => account._tag === 'Onboarding';

const unreachable = (account: Seen) => account._tag === 'Unreachable';

const connected =
  (...checks: ReadonlyArray<(account: Connected) => boolean>) =>
  (account: Seen) =>
    account._tag === 'Connected' && checks.every((check) => check(account));

const computers =
  (...names: ReadonlyArray<string>) =>
  (account: Connected) =>
    computerRowsOf(account.state)
      .map(({ name, online }) => `${name} ${online ? 'online' : 'offline'}`)
      .join() === names.join();

const tabs =
  (...labels: ReadonlyArray<string>) =>
  (account: Connected) =>
    pluginTabsOf(account.state)
      .map(({ label }) => label)
      .join() === labels.join();

const showing = (id: string) => (account: Connected) =>
  currentTabOf(account) === id;

const onRow = (plugin: string) => (account: Connected) =>
  computerRowsOf(account.state)
    .find(({ id }) => id === MACBOOK)
    ?.enabled.find((row) => row.plugin === plugin)?.on ?? null;

const line = (plugin: string, expected: string) => (account: Connected) =>
  onRow(plugin)(account)?.shown.line === expected;

const runner =
  (plugin: string, expected: 'process' | 'docker') => (account: Connected) =>
    onRow(plugin)(account)?.runner === expected;

const standing =
  (id: string, expected: ReturnType<typeof standingOf> | 'running') =>
  (account: Connected) => {
    const found = pluginTabsOf(account.state).find((each) => each.id === id);
    return (
      found !== undefined &&
      (found.running ? 'running' : standingOf(found)) === expected
    );
  };

const badge =
  (id: string, expected: 'busy' | 'failed' | null) => (account: Connected) =>
    pluginTabsOf(account.state).find((each) => each.id === id)?.badge ===
    expected;

const versions =
  (...expected: ReadonlyArray<string>) =>
  (account: Connected) =>
    pluginVersionsOf(account.state)
      .map(({ plugin, hash }) => `${plugin} ${hash}`)
      .join() === expected.join();

const failed = (reason: string) => (account: Connected) =>
  account.state.writes.some(
    (write) => write.phase === 'failed' && write.reason === reason,
  );

const settled = (account: Connected) =>
  account.state.writes.every((write) => write.phase === 'sent');

const pending = (account: Connected) =>
  account.state.writes.some((write) => write.phase === 'pending');

const stale = (reason: string | null) => (account: Connected) =>
  account.state.stale === reason;

const yours =
  (...names: ReadonlyArray<string>) =>
  (account: Connected) =>
    yoursOf(account.state)
      .map(({ plugin }) => plugin)
      .join() === names.join();

const grouped =
  (official: ReadonlyArray<string>, mine: ReadonlyArray<string>) =>
  (account: Connected) => {
    const row = computerRowsOf(account.state).find(({ id }) => id === MACBOOK);
    return (
      row !== undefined &&
      row.official.map(({ plugin }) => plugin).join() === official.join() &&
      row.yours.map(({ plugin }) => plugin).join() === mine.join()
    );
  };

const ownTab = (account: Connected) =>
  pluginTabsOf(account.state).find(({ id }) => id === 'plugin:diary')?.owner !==
  null;

const yoursStories = [
  story('uploads Diary', {
    steps: [giveYours('diary', 'Diary', 'A page a day, kept at home.')],
    expect: connected(
      yours('diary'),
      tabs('Todos', 'Diary'),
      ownTab,
      grouped(['bot', 'code', 'video'], []),
    ),
    next: [
      story('turns Diary off on this Computer', {
        steps: [chosen({ _tag: 'TurnOff', ...at('diary') })],
        expect: connected(
          yours('diary'),
          tabs('Todos'),
          grouped(['bot', 'code', 'video'], ['diary']),
        ),
        next: [
          story('turns it on again', {
            steps: [turnOn('diary')],
            expect: connected(tabs('Todos', 'Diary')),
          }),
        ],
      }),
      story('deletes Diary', {
        steps: [chosen({ _tag: 'Delete', plugin: 'diary' })],
        expect: connected(yours(), tabs('Todos'), settled),
        next: [
          story('uploads it again', {
            steps: [giveYours('diary', 'Diary', 'Back again.')],
            expect: connected(yours('diary'), tabs('Todos', 'Diary')),
          }),
        ],
      }),
      story('deletes Diary while Cloud is down', {
        steps: [
          cloud('unreachable'),
          chosen({ _tag: 'Delete', plugin: 'diary' }),
        ],
        expect: connected(yours('diary'), failed(UNREACHABLE)),
        next: [
          story('Cloud comes back, and the delete is tried again', {
            steps: [
              cloud('answering'),
              chosen({ _tag: 'Delete', plugin: 'diary' }),
            ],
            expect: connected(yours(), tabs('Todos')),
          }),
        ],
      }),
    ],
  }),
];

const changes = [
  story('runs Todos differently', {
    next: [
      story('stops Todos', {
        steps: [chosen({ _tag: 'Stop', ...at('todos') })],
        expect: connected(
          line('todos', 'Stopped'),
          standing('plugin:todos', 'stopped'),
        ),
        next: [
          story('starts it again', {
            steps: [chosen({ _tag: 'Start', ...at('todos') })],
            expect: connected(standing('plugin:todos', 'running')),
          }),
        ],
      }),
      story('turns Todos off', {
        steps: [chosen({ _tag: 'TurnOff', ...at('todos') })],
        expect: connected(tabs(), showing('computers')),
      }),
      story('runs Todos in Docker', {
        steps: [turnOn('todos', 'docker')],
        expect: connected(runner('todos', 'docker'), tabs('Todos')),
      }),
    ],
  }),
  story('picks more to use', {
    next: [
      story('enables Code', {
        steps: [turnOn('code')],
        expect: connected(tabs('Todos', 'Code'), line('code', 'Ready')),
      }),
      story('stops Code before it is on', {
        steps: [chosen({ _tag: 'Stop', ...at('code') })],
        expect: connected(failed('Code is off on Ada-MacBook now.')),
        next: [
          story('puts the failure away', {
            steps: [
              story.send({
                _tag: 'FailureDismissed',
                id: `${MACBOOK}/code`,
              }),
            ],
            expect: connected((account) => account.state.writes.length === 0),
          }),
        ],
      }),
      story('shows Computers', {
        steps: [tab('computers')],
        expect: connected(showing('computers')),
        next: [
          story('shows Todos again', {
            steps: [tab('plugin:todos')],
            expect: connected(showing('plugin:todos')),
          }),
          story('shows the Hub', {
            steps: [tab('hub')],
            expect: connected(showing('hub'), versions('todos 4c1e9a0')),
            next: [
              story('shows Todos', {
                steps: [tab('plugin:todos')],
                expect: connected(
                  showing('plugin:todos'),
                  (account) => settingsTabOf(account) === 'hub',
                ),
              }),
              story.child('version', versionStories),
            ],
          }),
        ],
      }),
    ],
  }),
  story('changes the Computer itself', {
    next: [
      story('renames the Computer Studio', {
        steps: [
          chosen({ _tag: 'Rename', computer: MACBOOK, displayName: 'Studio' }),
        ],
        expect: connected(computers('Studio online'), settled),
        next: [
          story('gives it back its own name', {
            steps: [
              chosen({ _tag: 'Rename', computer: MACBOOK, displayName: null }),
            ],
            expect: connected(computers('Ada-MacBook online')),
          }),
        ],
      }),
      story('removes the Computer', {
        steps: [chosen({ _tag: 'Remove', computer: MACBOOK })],
        expect: onboarding,
      }),
    ],
  }),
];

export const stories = [
  story('Cloud answers', {
    steps: [cloud('answering')],
    expect: onboarding,
    next: [
      story('connects a Computer', {
        steps: [connect('Ada-MacBook')],
        expect: connected(
          computers('Ada-MacBook online'),
          tabs('Todos'),
          showing('plugin:todos'),
          standing('plugin:todos', 'running'),
        ),
        next: [
          story('changes its Plugins', { next: changes }),
          story('has Plugins of its own', { next: yoursStories }),
          story('grows', {
            next: [
              story('connects another Computer', {
                steps: [connect('Ada-Mac-mini')],
                expect: connected(
                  computers('Ada-MacBook online', 'Ada-Mac-mini online'),
                  tabs('Todos'),
                ),
              }),
              story('stops the CLI on it', {
                steps: [stop('Ada-MacBook')],
                expect: connected(
                  computers('Ada-MacBook offline'),
                  standing('plugin:todos', 'offline'),
                ),
              }),
            ],
          }),
          story('meets delays and failures', {
            next: [
              story('Cloud slows down', {
                steps: [cloud('slow')],
                expect: connected(stale(null)),
                next: [
                  story('enables Code', {
                    steps: [turnOn('code')],
                    expect: connected(
                      pending,
                      tabs('Todos', 'Code'),
                      line('code', 'Turning on…'),
                      badge('plugin:code', 'busy'),
                    ),
                    next: [
                      story('Cloud answers', {
                        steps: [cloud('answering')],
                        expect: connected(line('code', 'Ready'), settled),
                      }),
                    ],
                  }),
                ],
              }),
              story('Cloud goes down', {
                steps: [cloud('unreachable')],
                expect: connected(
                  stale(UNREACHABLE),
                  computers('Ada-MacBook online'),
                ),
                next: [
                  story('enables Code', {
                    steps: [turnOn('code')],
                    expect: connected(failed(UNREACHABLE), tabs('Todos')),
                  }),
                  story('Cloud comes back', {
                    steps: [cloud('answering')],
                    expect: connected(stale(null)),
                  }),
                ],
              }),
              story('its Computer brings Plugins up slowly', {
                steps: [pace('held')],
                expect: connected(standing('plugin:todos', 'running')),
                next: [
                  story('enables Code', {
                    steps: [turnOn('code')],
                    expect: connected(
                      line('code', 'Preparing'),
                      standing('plugin:code', 'starting'),
                      badge('plugin:code', 'busy'),
                    ),
                    next: [
                      story('Code is ready', {
                        steps: [report('code', 'Ready', 'Listening')],
                        expect: connected(
                          line('code', 'Listening'),
                          standing('plugin:code', 'running'),
                          badge('plugin:code', null),
                        ),
                      }),
                      story('Code fails', {
                        steps: [
                          report('code', 'Failed', 'Port 4100 is taken.'),
                        ],
                        expect: connected(
                          line('code', 'Failed: Port 4100 is taken.'),
                          standing('plugin:code', 'failed'),
                          badge('plugin:code', 'failed'),
                        ),
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      story('Cloud slows down', {
        steps: [cloud('slow')],
        expect: onboarding,
        next: [
          story('connects a Computer', {
            steps: [connect('Ada-MacBook')],
            expect: onboarding,
            next: [
              story('Cloud answers', {
                steps: [cloud('answering')],
                expect: connected(computers('Ada-MacBook online')),
              }),
            ],
          }),
        ],
      }),
      story('Cloud goes down', {
        steps: [cloud('unreachable')],
        expect: unreachable,
        next: [
          story('Cloud comes back', {
            steps: [cloud('answering')],
            expect: onboarding,
          }),
        ],
      }),
    ],
  }),
  story('Cloud answers, and Plugin pages are slow to be found', {
    steps: [cloud('answering'), pageHost('slow'), connect('Ada-MacBook')],
    expect: connected(showing('plugin:todos')),
    next: [story.child('pages', 'plugin:todos', pageStories)],
  }),
];

export const checkingVersionStories = [
  story('shows the Hub', {
    steps: [tab('hub')],
    expect: connected(showing('hub')),
    next: [story.child('version', versionChecking)],
  }),
];
