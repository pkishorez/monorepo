import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Computers } from '../index.ts';
import {
  appGroupsOf,
  computerRowsOf,
  type Grouping,
  groupingOf,
} from '../logic/shared/index.ts';

const story = Story.for(Computers);

type Seen = Instance<typeof Computers>;

const MACBOOK = 'ada-macbook';

const rowsOf = ({ model, props }: Seen) =>
  props === undefined ? [] : computerRowsOf({ model, props });

const appsOf = ({ model, props, data }: Seen) =>
  props === undefined ? [] : appGroupsOf({ model, props, data });

const OFFLINE = 'This browser is offline.';

const ADA = 'ada@kestack.test';

const group = (grouping: Grouping) =>
  story.send({ _tag: 'GroupingChosen', grouping });

const online = (value: boolean) =>
  Story.control('network', 'SetOnline', { online: value });

const grouped =
  (grouping: Grouping, check: (computers: Seen) => boolean = () => true) =>
  (computers: Seen) =>
    groupingOf(computers) === grouping &&
    groupingOf({
      model: { ...computers.model, grouping: null },
      data: computers.data,
    }) === grouping &&
    check(computers);

const apps =
  (...expected: ReadonlyArray<string>) =>
  (computers: Seen) =>
    appsOf(computers)
      .map(
        ({ title, url, places }) =>
          `${title}${url === null ? '' : ' ↗'}: ${places.map(({ name }) => name).join(' ')}`,
      )
      .join('\n') === expected.join('\n');

const UNREACHABLE =
  'Could not reach Cloud at https://connect.fake. Check your connection.';

const cloud = (state: 'answering' | 'unreachable') =>
  Story.control('cloud', 'SetCloud', { cloud: state });

const run = (tag: 'Stop' | 'Start' | 'Reload', plugin: string) =>
  story.send({
    _tag: 'ChangeChosen',
    change: { _tag: tag, computer: MACBOOK, plugin },
  });

const row = (computers: Seen, plugin: string) =>
  rowsOf(computers)
    .find(({ id }) => id === MACBOOK)
    ?.plugins.find((each) => each.plugin === plugin);

const line = (plugin: string, expected: string) => (computers: Seen) =>
  row(computers, plugin)?.line === expected;

const NO_TOOL = 'yt-dlp is not installed. Run: brew install yt-dlp';

const missing = (tool: string | null) =>
  Story.control('cloud', 'SetMissing', {
    email: ADA,
    computer: 'Ada-MacBook',
    plugin: 'library',
    missing: tool,
  });

const broken = (computers: Seen) =>
  line('library', 'Not working')(computers) &&
  row(computers, 'library')?.why === NO_TOOL;

const failed = (reason: string) => (computers: Seen) =>
  row(computers, 'todos')?.failure?.reason === reason;

const names =
  (...expected: ReadonlyArray<string>) =>
  (computers: Seen) =>
    rowsOf(computers)
      .map(({ name, online }) => `${name} ${online ? 'online' : 'offline'}`)
      .join() === expected.join();

const FURNISHED = ['Ada-MacBook', 'Ada-Mac-mini', 'Build-box'].join(' ');

export const stories = [
  story('shows each app with the Computers it is on', {
    expect: grouped(
      'app',
      apps(
        `Todos ↗: ${FURNISHED}`,
        `Notes ↗: ${FURNISHED}`,
        `Library ↗: ${FURNISHED}`,
      ),
    ),
    next: [
      story('groups by Computer', {
        steps: [group('computer')],
        expect: grouped(
          'computer',
          names(
            'Ada-MacBook online',
            'Ada-Mac-mini online',
            'Build-box offline',
          ),
        ),
        next: [
          story('groups by app again', {
            steps: [group('app')],
            expect: grouped('app'),
          }),
        ],
      }),
      story('goes offline', {
        steps: [online(false)],
        expect: grouped(
          'app',
          (computers) =>
            computers.props?.stale === OFFLINE &&
            appsOf(computers).every(({ places }) =>
              places.every(({ stale }) => stale),
            ),
        ),
        next: [
          story('groups by Computer while offline', {
            steps: [group('computer')],
            expect: grouped('computer'),
          }),
        ],
      }),
    ],
  }),
  story('runs its apps differently', {
    next: [
      story('stops Todos', {
        steps: [run('Stop', 'todos')],
        expect: line('todos', 'Stopped'),
        next: [
          story('starts it again', {
            steps: [run('Start', 'todos')],
            expect: line('todos', 'Ready'),
          }),
        ],
      }),
      story('Library misses a tool it needs', {
        steps: [missing(NO_TOOL)],
        expect: broken,
        next: [
          story('reloads it without installing the tool', {
            steps: [run('Reload', 'library')],
            expect: broken,
          }),
          story('installs the tool, then reloads it', {
            steps: [missing(null), run('Reload', 'library')],
            expect: line('library', 'Ready'),
          }),
          story('reloads it while Cloud is down', {
            steps: [cloud('unreachable'), run('Reload', 'library')],
            expect: (computers) =>
              row(computers, 'library')?.failure?.reason === UNREACHABLE,
          }),
        ],
      }),
      story('stops Todos while Cloud is down', {
        steps: [cloud('unreachable'), run('Stop', 'todos')],
        expect: failed(UNREACHABLE),
        next: [
          story('puts the failure away', {
            steps: [
              story.send({
                _tag: 'FailureDismissed',
                id: `${MACBOOK}/todos`,
              }),
            ],
            expect: (computers) =>
              row(computers, 'todos')?.failure === null &&
              computers.model.writes.length === 0,
          }),
        ],
      }),
    ],
  }),
  story('changes the Computer itself', {
    next: [
      story('renames it Studio', {
        steps: [
          story.send({
            _tag: 'ChangeChosen',
            change: {
              _tag: 'Rename',
              computer: MACBOOK,
              displayName: 'Studio',
            },
          }),
        ],
        expect: (computers) =>
          rowsOf(computers).some(({ name }) => name === 'Studio'),
        next: [
          story('gives it back its own name', {
            steps: [
              story.send({
                _tag: 'ChangeChosen',
                change: {
                  _tag: 'Rename',
                  computer: MACBOOK,
                  displayName: null,
                },
              }),
            ],
            expect: (computers) =>
              rowsOf(computers).some(({ name }) => name === 'Ada-MacBook'),
          }),
        ],
      }),
      story('removes it', {
        steps: [
          story.send({
            _tag: 'ChangeChosen',
            change: { _tag: 'RemoveComputer', computer: MACBOOK },
          }),
        ],
        expect: (computers) =>
          !rowsOf(computers).some(({ id }) => id === MACBOOK),
      }),
    ],
  }),
];

export const emptyStories = [
  story('connects a Computer before adding any app', {
    steps: [
      Story.control('cloud', 'ConnectComputer', {
        email: 'ada@kestack.test',
        name: 'Ada-MacBook',
        kind: 'mac',
      }),
    ],
    expect: (computers) =>
      names('Ada-MacBook online')(computers) &&
      rowsOf(computers).every(({ noApps }) => noApps) &&
      grouped('app', apps())(computers),
    next: [
      story('groups by Computer', {
        steps: [group('computer')],
        expect: grouped('computer', (computers) =>
          rowsOf(computers).every(({ noApps }) => noApps),
        ),
      }),
      story('adds Todos', {
        steps: [
          Story.control('cloud', 'AddApp', {
            email: ADA,
            source: 'github.com/pkishorez/monorepo#todos',
          }),
        ],
        expect: apps('Todos ↗: Ada-MacBook'),
        next: [
          story('another browser turns Todos off on it', {
            steps: [
              Story.control('cloud', 'TurnAppOff', {
                email: ADA,
                computer: 'Ada-MacBook',
                app: 'todos',
              }),
            ],
            expect: apps('Todos ↗: '),
          }),
        ],
      }),
    ],
  }),
];
