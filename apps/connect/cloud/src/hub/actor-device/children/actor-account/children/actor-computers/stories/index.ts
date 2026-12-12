import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Computers } from '../index.ts';
import { addRowsOf, computerRowsOf, openedOf } from '../logic/shared/index.ts';

const story = Story.for(Computers);

type Seen = Instance<typeof Computers>;

type Check = (computers: Seen) => boolean;

const ADA = 'ada@kestack.test';

const MACBOOK = 'ada-macbook';

const BUILD_BOX = 'build-box';

const rowsOf = ({ model, props, data }: Seen) =>
  props === undefined ? [] : computerRowsOf({ model, props, data });

const pageOf = ({ model, props, data }: Seen) =>
  props === undefined ? null : openedOf({ model, props, data });

const addsOf = ({ model, props, data }: Seen) =>
  props === undefined || model.opened === null
    ? null
    : addRowsOf({ model, props, data }, model.opened);

const all =
  (...checks: ReadonlyArray<Check>): Check =>
  (computers) =>
    checks.every((check) => check(computers));

const open = (computer: string) =>
  story.send({ _tag: 'ComputerOpened', computer });

const back = story.send({ _tag: 'ComputerClosed' });

const dismiss = (id: string) => story.send({ _tag: 'FailureDismissed', id });

const online = (value: boolean) =>
  Story.control('network', 'SetOnline', { online: value });

const cloud = (state: 'answering' | 'unreachable') =>
  Story.control('cloud', 'SetCloud', { cloud: state });

const installing = (install: 'quick' | 'held' | 'refused') =>
  Story.control('cloud', 'SetInstall', { install });

const retire = (name: string) =>
  Story.control('cloud', 'RetireRelease', { name });

const connect = (name: string) =>
  Story.control('cloud', 'ConnectComputer', {
    email: ADA,
    name,
    kind: 'mac',
  });

const on = (computer: string) => ({
  run: (tag: 'Stop' | 'Start' | 'Reload' | 'TurnOff', plugin: string) =>
    story.send({
      _tag: 'ChangeChosen',
      change: { _tag: tag, computer, plugin },
    }),
  add: (plugin: string) =>
    story.send({
      _tag: 'ChangeChosen',
      change: { _tag: 'Install', computer, plugin, runner: 'process' },
    }),
});

const macbook = on(MACBOOK);

const buildBox = on(BUILD_BOX);

const listed =
  (...expected: ReadonlyArray<string>): Check =>
  (computers) =>
    computers.model.opened === null &&
    rowsOf(computers)
      .map(({ name, online: up }) => `${name} ${up ? 'online' : 'offline'}`)
      .join() === expected.join();

const showing =
  (computer: string): Check =>
  (computers) =>
    pageOf(computers)?.id === computer;

const apps =
  (...expected: ReadonlyArray<string>): Check =>
  (computers) =>
    pageOf(computers)
      ?.apps.map(({ title }) => title)
      .join() === expected.join();

const toAdd =
  (...expected: ReadonlyArray<string>): Check =>
  (computers) =>
    addsOf(computers)
      ?.map(({ title }) => title)
      .join() === expected.join();

const app = (computers: Seen, plugin: string) =>
  pageOf(computers)?.apps.find((each) => each.plugin === plugin);

const line =
  (plugin: string, expected: string): Check =>
  (computers) =>
    app(computers, plugin)?.line === expected;

const adding =
  (plugin: string): Check =>
  (computers) =>
    addsOf(computers)?.find((each) => each.plugin === plugin)?.adding === true;

const UNREACHABLE =
  'Could not reach Cloud at https://connect.fake. Check your connection.';

const NOT_OFFERED = 'Connect doesn’t offer this app any more.';

const NO_TOOL = 'yt-dlp is not installed. Run: brew install yt-dlp';

const OFFLINE = 'This browser is offline.';

const missing = (tool: string | null) =>
  Story.control('cloud', 'SetMissing', {
    email: ADA,
    computer: 'Ada-MacBook',
    plugin: 'library',
    missing: tool,
  });

const broken: Check = (computers) =>
  line('library', 'Not working')(computers) &&
  app(computers, 'library')?.why === NO_TOOL;

const failed =
  (plugin: string, reason: string): Check =>
  (computers) =>
    app(computers, plugin)?.failure?.reason === reason;

const refused =
  (plugin: string, reason: string | null): Check =>
  (computers) =>
    (addsOf(computers)?.find((each) => each.plugin === plugin)?.failure
      ?.reason ?? null) === reason;

const runsItsApps = story('runs its apps differently', {
  next: [
    story('stops Todos', {
      steps: [macbook.run('Stop', 'todos')],
      expect: line('todos', 'Stopped'),
      next: [
        story('starts it again', {
          steps: [macbook.run('Start', 'todos')],
          expect: line('todos', 'Ready'),
        }),
      ],
    }),
    story('Library misses a tool it needs', {
      steps: [missing(NO_TOOL)],
      expect: broken,
      next: [
        story('reloads it without installing the tool', {
          steps: [macbook.run('Reload', 'library')],
          expect: broken,
        }),
        story('installs the tool, then reloads it', {
          steps: [missing(null), macbook.run('Reload', 'library')],
          expect: line('library', 'Ready'),
        }),
        story('reloads it while Cloud is down', {
          steps: [cloud('unreachable'), macbook.run('Reload', 'library')],
          expect: failed('library', UNREACHABLE),
        }),
      ],
    }),
    story('stops Todos while Cloud is down', {
      steps: [cloud('unreachable'), macbook.run('Stop', 'todos')],
      expect: failed('todos', UNREACHABLE),
      next: [
        story('puts the failure away', {
          steps: [dismiss(`${MACBOOK}/todos`)],
          expect: (computers) =>
            app(computers, 'todos')?.failure === null &&
            computers.model.writes.length === 0,
        }),
      ],
    }),
  ],
});

const changesItsApps = story('changes which apps are on it', {
  next: [
    story('removes Notes from it', {
      steps: [macbook.run('TurnOff', 'notes')],
      expect: all(apps('Todos', 'Library'), toAdd('Notes')),
      next: [
        story('adds Notes again', {
          steps: [macbook.add('notes')],
          expect: all(apps('Todos', 'Library', 'Notes'), toAdd()),
        }),
        story('adds Notes again while the MacBook is slow to bring apps up', {
          steps: [
            Story.control('cloud', 'SetPace', { pace: 'held' }),
            macbook.add('notes'),
          ],
          expect: line('notes', 'Downloading…'),
        }),
      ],
    }),
    story('Cloud publishes a newer Library', {
      steps: [
        Story.control('cloud', 'PublishRelease', {
          name: 'library',
          version: '1.1.0',
        }),
      ],
      expect: line('library', 'Updating…'),
      next: [
        story('the MacBook takes it', {
          steps: [
            Story.control('cloud', 'TakeVersion', {
              email: ADA,
              computer: 'Ada-MacBook',
              plugin: 'library',
              version: '1.1.0',
            }),
          ],
          expect: line('library', 'Ready'),
        }),
        story('the MacBook holds it back', {
          steps: [
            Story.control('cloud', 'HoldUpdate', {
              email: ADA,
              computer: 'Ada-MacBook',
              plugin: 'library',
              update: 'It would break the videos you keep.',
            }),
          ],
          expect: (computers) =>
            line('library', 'Ready')(computers) &&
            app(computers, 'library')?.update ===
              'It would break the videos you keep.',
        }),
      ],
    }),
    story('adds a folder of its own from a terminal', {
      steps: [
        Story.control('cloud', 'AddApp', {
          email: ADA,
          app: './local-diary',
        }),
      ],
      expect: line('local-diary', 'Ready · Local'),
    }),
  ],
});

const changesTheComputer = story('changes the Computer itself', {
  next: [
    story('renames it Studio', {
      steps: [
        story.send({
          _tag: 'ChangeChosen',
          change: { _tag: 'Rename', computer: MACBOOK, displayName: 'Studio' },
        }),
      ],
      expect: (computers) => pageOf(computers)?.name === 'Studio',
      next: [
        story('gives it back its own name', {
          steps: [
            story.send({
              _tag: 'ChangeChosen',
              change: { _tag: 'Rename', computer: MACBOOK, displayName: null },
            }),
          ],
          expect: (computers) => pageOf(computers)?.name === 'Ada-MacBook',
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
      expect: listed('Ada-Mac-mini online', 'Build-box offline'),
    }),
    story('goes back to the list', {
      steps: [back],
      expect: listed(
        'Ada-MacBook online',
        'Ada-Mac-mini online',
        'Build-box offline',
      ),
    }),
  ],
});

export const stories = [
  story('lists its Computers', {
    expect: listed(
      'Ada-MacBook online',
      'Ada-Mac-mini online',
      'Build-box offline',
    ),
    next: [
      story('opens the MacBook', {
        steps: [open(MACBOOK)],
        expect: all(
          showing(MACBOOK),
          apps('Todos', 'Notes', 'Library'),
          toAdd(),
        ),
        next: [runsItsApps, changesItsApps, changesTheComputer],
      }),
      story('opens the Build box, which is offline', {
        steps: [open(BUILD_BOX)],
        expect: all(
          showing(BUILD_BOX),
          (computers) => pageOf(computers)?.usable === false,
          line('todos', 'Last known: Ready'),
        ),
        next: [
          story('removes Notes from it, then adds it again', {
            steps: [buildBox.run('TurnOff', 'notes'), buildBox.add('notes')],
            expect: line('notes', 'Starts when this Computer is back'),
          }),
          story('Cloud stops taking the Connect it runs', {
            steps: [
              Story.control('cloud', 'RaiseMinimum', {
                email: ADA,
                name: 'Build-box',
              }),
            ],
            expect: (computers) =>
              pageOf(computers)?.outdated === true &&
              pageOf(computers)?.tone === 'failed',
            next: [
              story('runs the newest Connect on it', {
                steps: [connect('Build-box')],
                expect: (computers) =>
                  pageOf(computers)?.outdated === false &&
                  pageOf(computers)?.usable === true,
              }),
            ],
          }),
        ],
      }),
      story('goes offline', {
        steps: [online(false)],
        expect: (computers) =>
          computers.props?.stale === OFFLINE &&
          rowsOf(computers).every(({ online: up }) => !up),
        next: [
          story('opens the MacBook while offline', {
            steps: [open(MACBOOK)],
            expect: all(
              showing(MACBOOK),
              line('todos', 'Last known: Ready'),
              (computers) => pageOf(computers)?.usable === false,
            ),
          }),
        ],
      }),
    ],
  }),
];

const addingGoesWrong = story(
  'adds an app, and Cloud does not take it at once',
  {
    next: [
      story('Cloud is slow to take Todos', {
        steps: [installing('held'), macbook.add('todos')],
        expect: all(apps(), adding('todos')),
        next: [
          story('Cloud takes it', {
            steps: [installing('quick')],
            expect: all(apps('Todos'), toAdd('Notes', 'Library')),
          }),
        ],
      }),
      story('Cloud refuses Todos', {
        steps: [installing('refused'), macbook.add('todos')],
        expect: all(apps(), refused('todos', NOT_OFFERED)),
        next: [
          story('puts the failure away', {
            steps: [dismiss(`${MACBOOK}/todos`)],
            expect: all(
              refused('todos', null),
              toAdd('Todos', 'Notes', 'Library'),
            ),
          }),
          story('tries again once Cloud takes it', {
            steps: [installing('quick'), macbook.add('todos')],
            expect: apps('Todos'),
          }),
        ],
      }),
      story('Cloud stops offering every app', {
        steps: [retire('todos'), retire('notes'), retire('library')],
        expect: all(apps(), toAdd()),
      }),
    ],
  },
);

export const emptyStories = [
  story('waits for its first Computer', {
    expect: (computers) =>
      rowsOf(computers).length === 0 && computers.model.awaiting,
    next: [
      story('connects a Computer, and its page opens', {
        steps: [connect('Ada-MacBook')],
        expect: all(
          showing(MACBOOK),
          apps(),
          toAdd('Todos', 'Notes', 'Library'),
        ),
        next: [
          story('adds Todos', {
            steps: [macbook.add('todos')],
            expect: all(
              apps('Todos'),
              line('todos', 'Ready'),
              toAdd('Notes', 'Library'),
            ),
            next: [
              story('removes Todos from it', {
                steps: [macbook.run('TurnOff', 'todos')],
                expect: all(
                  apps(),
                  toAdd('Todos', 'Notes', 'Library'),
                  (computers) => computers.props?.plugins.length === 0,
                ),
              }),
              story('another browser removes Todos from it', {
                steps: [
                  Story.control('cloud', 'TurnAppOff', {
                    email: ADA,
                    computer: 'Ada-MacBook',
                    app: 'todos',
                  }),
                ],
                expect: all(apps(), toAdd('Todos', 'Notes', 'Library')),
              }),
              story('goes back to the list', {
                steps: [back],
                expect: listed('Ada-MacBook online'),
              }),
            ],
          }),
          addingGoesWrong,
          story('goes back, then connects a second Computer', {
            steps: [back, connect('Ada-Mac-mini')],
            expect: listed('Ada-MacBook online', 'Ada-Mac-mini online'),
          }),
        ],
      }),
    ],
  }),
];
