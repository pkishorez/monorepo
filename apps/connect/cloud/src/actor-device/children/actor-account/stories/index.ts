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
  pluginReleasesOf,
  pluginTabsOf,
  settingsTabOf,
  standingOf,
} from '../logic/shared/index.ts';

const story = Story.for(Account);

type Seen = Instance<typeof Account>;
type Connected = Extract<Seen, { readonly _tag: 'Connected' }>;

const ADA = 'ada@kestack.test';
const MACBOOK = 'ada-macbook';
const MINI = 'ada-mac-mini';
const UNREACHABLE =
  'Could not reach Connect Cloud at https://connect.fake. Check your connection.';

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

const report = (
  plugin: string,
  status: 'Preparing' | 'Starting' | 'Ready' | 'Failed' | 'Stopped',
  line: string | null = null,
) =>
  Story.control('computers', 'ReportStatus', {
    email: ADA,
    computer: MACBOOK,
    plugin,
    instance: 'default',
    status,
    line,
  });

const addLocal = (computer: string, name: string, title: string) =>
  Story.control('computers', 'AddLocalPlugin', {
    email: ADA,
    computer,
    name,
    title,
    about: `${title}, made on this Computer.`,
  });

const chosen = (change: Change) => story.send({ _tag: 'ChangeChosen', change });

const at = (plugin: string, name = 'default', computer = MACBOOK) => ({
  computer,
  plugin,
  name,
});

const enable = (plugin: string, computer = MACBOOK) =>
  chosen({
    _tag: 'Add',
    ...at(plugin, 'default', computer),
    runner: 'process',
  });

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

const line =
  (plugin: string, expected: string, name = 'default', computer = MACBOOK) =>
  (account: Connected) =>
    computerRowsOf(account.state)
      .find(({ id }) => id === computer)
      ?.enabled.find((row) => row.plugin === plugin)
      ?.instances.find((instance) => instance.name === name)?.shown.line ===
    expected;

const instances =
  (plugin: string, ...names: ReadonlyArray<string>) =>
  (account: Connected) =>
    (
      computerRowsOf(account.state)
        .find(({ id }) => id === MACBOOK)
        ?.enabled.find((row) => row.plugin === plugin)
        ?.instances.map(({ name }) => name) ?? []
    ).join() === names.join();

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

const releases =
  (...expected: ReadonlyArray<string>) =>
  (account: Connected) =>
    pluginReleasesOf(account.state)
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
        steps: [chosen({ _tag: 'Delete', ...at('todos') })],
        expect: connected(tabs(), showing('computers')),
      }),
      story('adds an instance of Todos called work', {
        steps: [
          chosen({ _tag: 'Add', ...at('todos', 'work'), runner: 'docker' }),
        ],
        expect: connected(instances('todos', 'default', 'work'), tabs('Todos')),
        next: [
          story('deletes it', {
            steps: [chosen({ _tag: 'Delete', ...at('todos', 'work') })],
            expect: connected(instances('todos', 'default')),
          }),
        ],
      }),
    ],
  }),
  story('picks more to use', {
    next: [
      story('enables Code', {
        steps: [enable('code')],
        expect: connected(tabs('Todos', 'Code'), line('code', 'Ready')),
      }),
      story('adds an instance of Todos with a name it already has', {
        steps: [chosen({ _tag: 'Add', ...at('todos'), runner: 'process' })],
        expect: connected(
          failed(
            'Todos already has an Instance called default on Ada-MacBook.',
          ),
        ),
        next: [
          story('puts the failure away', {
            steps: [
              story.send({
                _tag: 'FailureDismissed',
                id: `${MACBOOK}/todos/default`,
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
          story('shows the App', {
            steps: [tab('app')],
            expect: connected(showing('app'), releases('todos 4c1e9a0')),
            next: [
              story('shows Todos', {
                steps: [tab('plugin:todos')],
                expect: connected(
                  showing('plugin:todos'),
                  (account) => settingsTabOf(account) === 'app',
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
  story('Connect Cloud answers', {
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
          story('grows', {
            next: [
              story('connects another Computer', {
                steps: [connect('Ada-Mac-mini')],
                expect: connected(
                  computers('Ada-MacBook online', 'Ada-Mac-mini online'),
                  tabs('Todos'),
                ),
                next: [
                  story('adds a Local Plugin called Notes to both', {
                    steps: [
                      addLocal(MACBOOK, 'notes', 'Notes'),
                      addLocal(MINI, 'notes', 'Notes'),
                    ],
                    expect: connected(tabs('Todos')),
                    next: [
                      story('enables Notes on both', {
                        steps: [enable('notes'), enable('notes', MINI)],
                        expect: connected(
                          tabs(
                            'Todos',
                            'Notes · Ada-MacBook',
                            'Notes · Ada-Mac-mini',
                          ),
                        ),
                      }),
                    ],
                  }),
                ],
              }),
              story('adds a Local Plugin called Notes', {
                steps: [addLocal(MACBOOK, 'notes', 'Notes')],
                expect: connected(tabs('Todos')),
                next: [
                  story('enables it', {
                    steps: [enable('notes')],
                    expect: connected(
                      tabs('Todos', 'Notes'),
                      standing(`local:${MACBOOK}:notes`, 'running'),
                    ),
                  }),
                ],
              }),
              story('stops ke-connect on it', {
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
              story('Connect Cloud slows down', {
                steps: [cloud('slow')],
                expect: connected(stale(null)),
                next: [
                  story('enables Code', {
                    steps: [enable('code')],
                    expect: connected(
                      pending,
                      tabs('Todos', 'Code'),
                      line('code', 'Adding…'),
                      badge('plugin:code', 'busy'),
                    ),
                    next: [
                      story('Connect Cloud answers', {
                        steps: [cloud('answering')],
                        expect: connected(line('code', 'Ready'), settled),
                      }),
                    ],
                  }),
                ],
              }),
              story('Connect Cloud goes down', {
                steps: [cloud('unreachable')],
                expect: connected(
                  stale(UNREACHABLE),
                  computers('Ada-MacBook online'),
                ),
                next: [
                  story('enables Code', {
                    steps: [enable('code')],
                    expect: connected(failed(UNREACHABLE), tabs('Todos')),
                  }),
                  story('Connect Cloud comes back', {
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
                    steps: [enable('code')],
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
      story('Connect Cloud slows down', {
        steps: [cloud('slow')],
        expect: onboarding,
        next: [
          story('connects a Computer', {
            steps: [connect('Ada-MacBook')],
            expect: onboarding,
            next: [
              story('Connect Cloud answers', {
                steps: [cloud('answering')],
                expect: connected(computers('Ada-MacBook online')),
              }),
            ],
          }),
        ],
      }),
      story('Connect Cloud goes down', {
        steps: [cloud('unreachable')],
        expect: unreachable,
        next: [
          story('Connect Cloud comes back', {
            steps: [cloud('answering')],
            expect: onboarding,
          }),
        ],
      }),
    ],
  }),
  story('Connect Cloud answers, and Plugin pages are slow to be found', {
    steps: [cloud('answering'), pageHost('slow'), connect('Ada-MacBook')],
    expect: connected(showing('plugin:todos')),
    next: [story.child('pages', 'plugin:todos', pageStories)],
  }),
];

export const checkingVersionStories = [
  story('shows the App', {
    steps: [tab('app')],
    expect: connected(showing('app')),
    next: [story.child('version', versionChecking)],
  }),
];
