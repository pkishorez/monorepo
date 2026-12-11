import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import {
  emptyStories as computersEmpty,
  stories as computersStories,
} from '../children/actor-computers/stories/index.ts';
import {
  brokenStories as tabBroken,
  stories as tabStories,
} from '../children/actor-plugin-tab/stories/index.ts';
import {
  checkingStories as settingsChecking,
  stories as settingsStories,
} from '../children/actor-settings/stories/index.ts';
import { Account } from '../index.ts';
import { Schema } from 'effect';
import type { World } from '@kestack/kabuki/fake/types';
import {
  currentTabOf,
  isFilled,
  linkAppsOf,
  type Listed,
  listingOf,
  OFFLINE,
  pluginTabsOf,
  type Standing,
  waitingLinkOf,
} from '../logic/shared/index.ts';

const story = Story.for(Account);

type Seen = Instance<typeof Account>;

type Check = (account: Seen, listing: Listed) => boolean;

const ADA = 'ada@kestack.test';

const ADA_ID = 'local_YWRhQGtlc3RhY2sudGVzdA';

const connect = (name: string, kind: 'mac' | 'linux' = 'mac') =>
  Story.control('cloud', 'ConnectComputer', { email: ADA, name, kind });

const addApps = ['todos', 'notes', 'library'].map((app) =>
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

const inApp = Story.control('phone', 'SetPhone', { where: 'app' });

const share = (url: string) => Story.control('phone', 'SharesLink', { url });

const LINK = 'https://example.com/a-long-read';

const offered =
  (...titles: ReadonlyArray<string>): Check =>
  (account) =>
    waitingLinkOf(account)?.url === LINK &&
    linkAppsOf(account)
      .map(({ title }) => title)
      .join() === titles.join();

const noSheet: Check = (account) => waitingLinkOf(account) === null;

const tab = (id: string) => story.send({ _tag: 'TabChosen', tab: id });

const listed =
  (...checks: ReadonlyArray<Check>) =>
  (account: Seen) => {
    const listing = listingOf(account);
    return (
      listing._tag === 'Listed' &&
      checks.every((check) => check(account, listing))
    );
  };

const tabs =
  (...titles: ReadonlyArray<string>): Check =>
  (_, listing) =>
    pluginTabsOf(listing)
      .map(({ title }) => title)
      .join() === titles.join();

const showing =
  (id: string): Check =>
  (account) =>
    currentTabOf(account) === id;

const standing =
  (id: string, expected: Standing): Check =>
  (_, listing) =>
    pluginTabsOf(listing).find((each) => each.id === id)?.standing === expected;

const page = (said: 'PageOpens' | 'PageDraws') => (app: string) =>
  Story.control('frames', said, { app });

const fills = (on: boolean) =>
  Story.control('frames', 'PageFills', { app: 'todos', fills: on });

const pageShown =
  (id: string): Check =>
  (account) =>
    account.children.tabs.find(({ key }) => key === id)?._tag === 'Shown';

const badge =
  (id: string, expected: 'busy' | 'failed' | null): Check =>
  (_, listing) =>
    pluginTabsOf(listing).find((each) => each.id === id)?.badge === expected;

const stale =
  (reason: string | null): Check =>
  (_, listing) =>
    listing.stale === reason;

const computers =
  (...names: ReadonlyArray<string>): Check =>
  (_, listing) =>
    listing.computers.map(({ name }) => name).join() === names.join();

const Sent = Schema.Struct({
  delivered: Schema.Array(
    Schema.Struct({ plugin: Schema.String, plan: Schema.Unknown }),
  ),
  owed: Schema.Array(
    Schema.Struct({ plugin: Schema.String, plan: Schema.Unknown }),
  ),
});

const plansIn = (world: World, kind: 'delivered' | 'owed') =>
  Schema.decodeUnknownSync(Sent)(world.doors)
    [kind].map(({ plugin, plan }) => `${plugin} ${JSON.stringify(plan)}`)
    .join('\n');

const plan = (plugin: string, keep: ReadonlyArray<string>) =>
  `${plugin} ${JSON.stringify({ _tag: 'Computers', account: ADA_ID, keep })}`;

const sent =
  (
    check: (account: Seen) => boolean,
    delivered: ReadonlyArray<string>,
    owed: ReadonlyArray<string> = [],
  ) =>
  (account: Seen, world: World) =>
    check(account) &&
    plansIn(world, 'delivered') === delivered.join('\n') &&
    plansIn(world, 'owed') === owed.join('\n');

const UNREACHABLE =
  'Could not reach Cloud at https://connect.fake. Check your connection.';

const ALL = ['Todos', 'Notes', 'Library'];

export const stories = [
  story('Cloud answers', {
    steps: [cloud('answering')],
    expect: listed(tabs(), showing('computers')),
    next: [
      story.child('computers', computersEmpty),
      story('only Notes takes links when one is shared', {
        steps: [
          Story.control('cloud', 'AddApp', {
            email: ADA,
            source: 'github.com/pkishorez/monorepo#notes',
          }),
          connect('Ada-MacBook'),
          inApp,
          share(LINK),
        ],
        expect: listed(noSheet, showing('plugin:notes')),
      }),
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
              story('its page draws, then Todos restarts, and its page stays', {
                steps: [
                  page('PageOpens')('todos'),
                  page('PageDraws')('todos'),
                  report('todos', 'Starting', 'Migrating'),
                ],
                expect: listed(
                  pageShown('plugin:todos'),
                  standing('plugin:todos', 'starting'),
                ),
              }),
              story('its page opens something over the whole screen', {
                steps: [
                  page('PageOpens')('todos'),
                  page('PageDraws')('todos'),
                  fills(true),
                ],
                expect: listed(isFilled),
                next: [
                  story('leaves it, and the tabs are back', {
                    steps: [fills(false)],
                    expect: listed((account) => !isFilled(account)),
                  }),
                  story('opens Settings, with the tabs there', {
                    steps: [tab('settings')],
                    expect: listed((account) => !isFilled(account)),
                  }),
                  story('its page reloads, and the tabs are back', {
                    steps: [page('PageOpens')('todos')],
                    expect: listed((account) => !isFilled(account)),
                  }),
                ],
              }),
              story('opens Settings, and comes back to Todos', {
                steps: [tab('settings'), tab('plugin:todos')],
                expect: listed(
                  showing('plugin:todos'),
                  (account) => account.children.tabs.length === 1,
                ),
              }),
            ],
          }),
          story('another app on the phone shares a link', {
            steps: [inApp, share(LINK)],
            expect: listed(offered('Notes', 'Library')),
            next: [
              story('opens it in Notes', {
                steps: [
                  story.send({
                    _tag: 'LinkAppChosen',
                    link: 'shared-1',
                    plugin: 'notes',
                  }),
                ],
                expect: listed(noSheet, showing('plugin:notes')),
                next: [
                  story('shares another, and Notes comes first', {
                    steps: [share(LINK)],
                    expect: listed(offered('Notes', 'Library')),
                  }),
                ],
              }),
              story('opens it in Library, which then comes first', {
                steps: [
                  story.send({
                    _tag: 'LinkAppChosen',
                    link: 'shared-1',
                    plugin: 'library',
                  }),
                  share(LINK),
                ],
                expect: listed(offered('Library', 'Notes')),
              }),
              story('closes the sheet, and the link waits', {
                steps: [story.send({ _tag: 'LinkPutOff', link: 'shared-1' })],
                expect: listed(noSheet, showing('computers')),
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
                ],
              }),
              story('its Computer brings apps up slowly', {
                steps: [pace('held'), connect('Ada-Mac-mini')],
                expect: listed(
                  standing('plugin:todos', 'running'),
                  badge('plugin:todos', null),
                ),
              }),
              story('opens Todos, which misses a tool it needs', {
                steps: [
                  Story.control('cloud', 'SetMissing', {
                    email: ADA,
                    computer: 'Ada-MacBook',
                    plugin: 'todos',
                    missing: 'git is not installed. Run: brew install git',
                  }),
                  tab('plugin:todos'),
                ],
                expect: listed(
                  showing('plugin:todos'),
                  standing('plugin:todos', 'failed'),
                ),
                next: [story.child('tabs', 'plugin:todos', tabBroken)],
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
    expect: (account) => listingOf(account)._tag === 'Unreachable',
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
  story('opens Library, which failed on the Mac mini', {
    steps: [tab('plugin:library')],
    expect: listed(
      showing('plugin:library'),
      standing('plugin:library', 'running'),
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

const removeComputer = (name: string) =>
  Story.control('cloud', 'RemoveComputer', { email: ADA, name });

const removeApp = (app: string) =>
  Story.control('cloud', 'RemoveApp', { email: ADA, app });

const turnOff = (computer: string, app: string) =>
  Story.control('cloud', 'TurnAppOff', { email: ADA, computer, app });

const online = (value: boolean) =>
  Story.control('network', 'SetOnline', { online: value });

const doorsAnswer = (answering: 'answering' | 'unreachable') =>
  Story.control('doors', 'SetDoors', { answering });

const BOTH = ['ada-mac-mini', 'ada-macbook'];

const OPENED = [plan('notes', BOTH), plan('todos', BOTH)];

export const doorStories = [
  story('another browser removes Ada-Mac-mini', {
    steps: [removeComputer('Ada-Mac-mini')],
    expect: sent(listed(computers('Ada-MacBook')), [
      ...OPENED,
      plan('notes', ['ada-macbook']),
      plan('todos', ['ada-macbook']),
    ]),
  }),
  story('changes its apps elsewhere', {
    next: [
      story('removes Notes', {
        steps: [removeApp('notes')],
        expect: sent(listed(tabs('Todos', 'Library')), [
          ...OPENED,
          plan('notes', []),
        ]),
      }),
      story('turns Todos off on Ada-Mac-mini', {
        steps: [turnOff('Ada-Mac-mini', 'todos')],
        expect: sent(listed(), [...OPENED, plan('todos', ['ada-macbook'])]),
      }),
      story('the app doors stop answering, and Notes is removed', {
        steps: [doorsAnswer('unreachable'), removeApp('notes')],
        expect: sent(listed(), OPENED, [plan('notes', [])]),
        next: [
          story('the app doors answer again', {
            steps: [doorsAnswer('answering')],
            expect: sent(listed(), [...OPENED, plan('notes', [])]),
          }),
        ],
      }),
    ],
  }),
  story('goes offline, and another browser removes Ada-Mac-mini', {
    steps: [online(false), removeComputer('Ada-Mac-mini')],
    expect: sent(
      listed(stale(OFFLINE), computers('Ada-MacBook', 'Ada-Mac-mini')),
      OPENED,
    ),
    next: [
      story('comes back online', {
        steps: [online(true)],
        expect: sent(listed(stale(null), computers('Ada-MacBook')), [
          ...OPENED,
          plan('notes', ['ada-macbook']),
          plan('todos', ['ada-macbook']),
        ]),
      }),
    ],
  }),
];

export const accountIs =
  (tag: 'Loading' | 'Listed' | 'Unreachable') => (account: Seen) =>
    listingOf(account)._tag === tag;
