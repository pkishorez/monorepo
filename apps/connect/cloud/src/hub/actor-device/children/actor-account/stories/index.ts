import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import {
  emptyStories as computersEmpty,
  stories as computersStories,
} from '../children/actor-computers/stories/index.ts';
import { stories as tabStories } from '../children/actor-plugin-tab/stories/index.ts';
import {
  checkingStories as settingsChecking,
  stories as settingsStories,
  unreachableStories as settingsUnreachable,
} from '../children/actor-settings/stories/index.ts';
import { Account } from '../index.ts';
import {
  currentTabOf,
  pluginTabsOf,
  type Standing,
} from '../logic/shared/index.ts';

const story = Story.for(Account);

type Seen = Instance<typeof Account>;
type Listed = Extract<Seen, { readonly _tag: 'Listed' }>;

const ADA = 'ada@kestack.test';

const connect = (name: string, kind: 'mac' | 'linux' = 'mac') =>
  Story.control('cloud', 'ConnectComputer', { email: ADA, name, kind });

const addApps = ['todos', 'bookmarks', 'video'].map((app) =>
  Story.control('cloud', 'AddApp', {
    email: ADA,
    source: `github.com/pkishorez/monorepo#${app}`,
  }),
);

const stop = (name: string) =>
  Story.control('cloud', 'StopComputer', { email: ADA, name });

const cloud = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('cloud', 'SetCloud', { cloud: state });

const pace = (state: 'quick' | 'held') =>
  Story.control('cloud', 'SetPace', { pace: state });

const report = (
  plugin: string,
  status: 'Preparing' | 'Starting' | 'Ready' | 'Failed' | 'Stopped',
  line: string | null = null,
) =>
  Story.control('cloud', 'ReportStatus', {
    email: ADA,
    computer: 'Ada-MacBook',
    plugin,
    status,
    line,
  });

const tab = (id: string) => story.send({ _tag: 'TabChosen', tab: id });

const listed =
  (...checks: ReadonlyArray<(account: Listed) => boolean>) =>
  (account: Seen) =>
    account._tag === 'Listed' && checks.every((check) => check(account));

const tabs =
  (...titles: ReadonlyArray<string>) =>
  (account: Listed) =>
    pluginTabsOf(account.state)
      .map(({ title }) => title)
      .join() === titles.join();

const showing = (id: string) => (account: Listed) =>
  currentTabOf(account) === id;

const standing = (id: string, expected: Standing) => (account: Listed) =>
  pluginTabsOf(account.state).find((each) => each.id === id)?.standing ===
  expected;

const badge =
  (id: string, expected: 'busy' | 'failed' | null) => (account: Listed) =>
    pluginTabsOf(account.state).find((each) => each.id === id)?.badge ===
    expected;

const stale = (reason: string | null) => (account: Listed) =>
  account.state.stale === reason;

const UNREACHABLE =
  'Could not reach Cloud at https://connect.fake. Check your connection.';

const ALL = ['Todos', 'Bookmarks', 'Video'];

export const stories = [
  story('Cloud answers', {
    steps: [cloud('answering')],
    expect: listed(tabs(), showing('computers')),
    next: [
      story.child('computers', computersEmpty),
      story('adds three apps and connects a Computer', {
        steps: [...addApps, connect('Ada-MacBook')],
        expect: listed(tabs(...ALL), standing('plugin:todos', 'running')),
        next: [
          story('opens Todos', {
            steps: [tab('plugin:todos')],
            expect: listed(
              showing('plugin:todos'),
              (account) => account.children.tabs.length === 1,
            ),
            next: [
              story('opens Settings, and comes back to Todos', {
                steps: [tab('settings'), tab('plugin:todos')],
                expect: listed(
                  showing('plugin:todos'),
                  (account) => account.children.tabs.length === 1,
                ),
              }),
            ],
          }),
          story('stops the CLI on it', {
            steps: [stop('Ada-MacBook')],
            expect: listed(standing('plugin:todos', 'offline')),
          }),
          story('meets delays and failures', {
            next: [
              story('Cloud goes down', {
                steps: [cloud('unreachable')],
                expect: listed(stale(UNREACHABLE), tabs(...ALL)),
                next: [
                  story('Cloud comes back', {
                    steps: [cloud('answering')],
                    expect: listed(stale(null)),
                  }),
                  story.child('settings', settingsUnreachable),
                ],
              }),
              story('its Computer brings apps up slowly', {
                steps: [pace('held'), connect('Ada-Mac-mini')],
                expect: listed(
                  standing('plugin:todos', 'running'),
                  badge('plugin:todos', null),
                ),
              }),
              story('Todos fails', {
                steps: [report('todos', 'Failed', 'Port 4100 is taken.')],
                expect: listed(
                  standing('plugin:todos', 'failed'),
                  badge('plugin:todos', 'failed'),
                ),
                next: [
                  story('Todos is getting ready again', {
                    steps: [report('todos', 'Starting', 'Migrating')],
                    expect: listed(
                      standing('plugin:todos', 'starting'),
                      badge('plugin:todos', 'busy'),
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
  story('Cloud goes down', {
    steps: [cloud('unreachable')],
    expect: (account) => account._tag === 'Unreachable',
    next: [
      story('Cloud comes back', {
        steps: [cloud('answering')],
        expect: listed(tabs()),
      }),
    ],
  }),
];

export const furnishedStories = [
  story('looks at its Computers', {
    expect: listed(showing('computers')),
    next: [story.child('computers', computersStories)],
  }),
  story('opens Settings', {
    steps: [tab('settings')],
    expect: listed(showing('settings')),
    next: [story.child('settings', settingsStories)],
  }),
  story('opens Video, which failed on the Mac mini', {
    steps: [tab('plugin:video')],
    expect: listed(
      showing('plugin:video'),
      standing('plugin:video', 'running'),
    ),
  }),
];

export const slowDoorStories = [
  story('opens Todos', {
    steps: [tab('plugin:todos')],
    expect: listed(showing('plugin:todos')),
    next: [story.child('tabs', 'plugin:todos', tabStories)],
  }),
];

export const checkingVersionStories = [
  story('opens Settings', {
    steps: [tab('settings')],
    expect: listed(showing('settings')),
    next: [story.child('settings', settingsChecking)],
  }),
];
