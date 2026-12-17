import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Computers } from '../index.ts';
import { permissionLinesOf } from '../../../logic/shared/index.ts';
import {
  addingOf,
  addRowsOf,
  computerRowsOf,
  openedOf,
  pickedOf,
  screenOf,
  summaryOf,
} from '../logic/shared/index.ts';

const story = Story.for(Computers);

type Seen = Instance<typeof Computers>;

type Check = (computers: Seen) => boolean;

const ADA = 'ada@kestack.test';

const MACBOOK = 'ada-macbook';

const BUILD_BOX = 'build-box';

const rowsOf = ({ model, props, data }: Seen) =>
  props === undefined ? [] : computerRowsOf({ model, props, data });

const pageOf = ({ model, props, data }: Seen) =>
  props === undefined ? null : pickedOf({ model, props, data });

const shown = ({ model, props, data }: Seen) =>
  props === undefined ? null : screenOf({ model, props, data });

const addsOf = ({ model, props, data }: Seen) => {
  if (props === undefined) return null;
  const self = { model, props, data };
  const picked = pickedOf(self);
  return picked === null ? null : addRowsOf(self, picked.id);
};

const openApp = (computer: string, plugin: string) =>
  story.send({ _tag: 'AppOpened', computer, plugin });

const openAdds = (computer: string) =>
  story.send({ _tag: 'AddOpened', computer });

const opening =
  (title: string, line: string): Check =>
  ({ model, props, data }) => {
    const opened =
      props === undefined ? null : openedOf({ model, props, data });
    return opened?.app.title === title && opened.app.line === line;
  };

const offering =
  (computer: string, ...expected: ReadonlyArray<string>): Check =>
  ({ model, props, data }) => {
    const adding =
      props === undefined ? null : addingOf({ model, props, data });
    return (
      adding?.computer.name === computer &&
      adding.rows.map(({ title }) => title).join() === expected.join()
    );
  };

const all =
  (...checks: ReadonlyArray<Check>): Check =>
  (computers) =>
    checks.every((check) => check(computers));

const pick = (computer: string | null) =>
  story.send({ _tag: 'ComputerPicked', computer });

const list = (open: boolean) => story.send({ _tag: 'PickerOpened', open });

const remove = (computer: string) =>
  story.send({
    _tag: 'ChangeChosen',
    change: { _tag: 'RemoveComputer', computer },
  });

const dismiss = (id: string) => story.send({ _tag: 'FailureDismissed', id });

const online = (value: boolean) =>
  Story.control('network', 'SetOnline', { online: value });

const cloud = (state: 'answering' | 'slow' | 'unreachable') =>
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

const fallBehind = (required: boolean) =>
  Story.control('cloud', 'FallBehind', {
    email: ADA,
    name: 'Ada-MacBook',
    required,
  });

const updating = (pace: 'quick' | 'held' | 'failing') =>
  Story.control('cloud', 'SetUpdating', { updating: pace });

const updateMacbook = story.send({
  _tag: 'ChangeChosen',
  change: { _tag: 'Update', computer: MACBOOK },
});

const buildBox = on(BUILD_BOX);

const together =
  (...expected: ReadonlyArray<string>): Check =>
  (computers) => {
    const seen = shown(computers);
    return (
      seen?._tag === 'All' &&
      seen.sections
        .map(
          ({ computer }) =>
            `${computer.name} ${computer.online ? 'online' : 'offline'}`,
        )
        .join() === expected.join()
    );
  };

const summary =
  (expected: string | null): Check =>
  (computers) =>
    summaryOf(rowsOf(computers)) === expected;

const addable =
  (...expected: ReadonlyArray<string>): Check =>
  (computers) => {
    const seen = shown(computers);
    return (
      seen?._tag === 'All' &&
      seen.sections
        .filter((section) => section.addable)
        .map(({ computer }) => computer.name)
        .join() === expected.join()
    );
  };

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

const updateIs =
  (
    expected: {
      readonly required: boolean;
      readonly line: string;
      readonly updating: boolean;
    } | null,
  ): Check =>
  (computers) =>
    JSON.stringify(pageOf(computers)?.update ?? null) ===
    JSON.stringify(expected);

const line =
  (plugin: string, expected: string): Check =>
  (computers) =>
    app(computers, plugin)?.line === expected;

const adding =
  (plugin: string): Check =>
  (computers) =>
    addsOf(computers)?.find((each) => each.plugin === plugin)?.adding === true;

const asked =
  (title: string, line: string): Check =>
  ({ model, props, data }) => {
    const asking =
      props === undefined
        ? null
        : (addingOf({ model, props, data })?.asking ?? null);
    return (
      asking?.title === title &&
      permissionLinesOf(asking.permissions).includes(line)
    );
  };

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
        story('chooses to add Notes, which asks to run agents and use a key', {
          steps: [
            story.send({
              _tag: 'AddChosen',
              computer: MACBOOK,
              plugin: 'notes',
            }),
          ],
          expect: asked('Notes', 'Runs AI agents on this Computer'),
          next: [
            story('allows it', {
              steps: [story.send({ _tag: 'AddConfirmed' })],
              expect: all(
                apps('Todos', 'Library', 'Notes'),
                (computers) => computers.model.asking === null,
              ),
            }),
            story('leaves without adding it', {
              steps: [story.send({ _tag: 'AddLeft' })],
              expect: all(
                apps('Todos', 'Library'),
                (computers) => computers.model.asking === null,
              ),
            }),
          ],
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
      expect: line('library', 'Ready'),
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
    story('removes it from Connect', {
      next: [
        story('Cloud takes it at once', {
          steps: [remove(MACBOOK)],
          expect: together('Ada-Mac-mini online', 'Build-box offline'),
        }),
        story('Cloud is slow to take it', {
          steps: [cloud('slow'), remove(MACBOOK)],
          expect: (computers) => pageOf(computers)?.removing === true,
          next: [
            story('Cloud takes it', {
              steps: [cloud('answering')],
              expect: together('Ada-Mac-mini online', 'Build-box offline'),
            }),
          ],
        }),
        story('Cloud is down', {
          steps: [cloud('unreachable'), remove(MACBOOK)],
          expect: (computers) =>
            pageOf(computers)?.failure?.reason === UNREACHABLE,
          next: [
            story('puts the failure away', {
              steps: [dismiss(`${MACBOOK}#remove`)],
              expect: (computers) =>
                pageOf(computers)?.failure === null &&
                computers.model.writes.length === 0,
            }),
          ],
        }),
      ],
    }),
    story('picks All Computers again', {
      steps: [pick(null)],
      expect: together(
        'Ada-MacBook online',
        'Ada-Mac-mini online',
        'Build-box offline',
      ),
    }),
  ],
});

const picksOne = story('opens the list of Computers', {
  steps: [list(true)],
  expect: (computers) => computers.model.picking,
  next: [
    story('picks the MacBook', {
      steps: [pick(MACBOOK)],
      expect: all(
        showing(MACBOOK),
        (computers) => !computers.model.picking,
        apps('Todos', 'Notes', 'Library'),
        toAdd(),
      ),
      next: [runsItsApps, changesItsApps, changesTheComputer],
    }),
    story('picks the Build box, which is offline', {
      steps: [pick(BUILD_BOX)],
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
            Story.control('cloud', 'RefuseOldCli', {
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
        story('another browser removes the Build box', {
          steps: [
            Story.control('cloud', 'RemoveComputer', {
              email: ADA,
              name: 'Build-box',
            }),
          ],
          expect: together('Ada-MacBook online', 'Ada-Mac-mini online'),
        }),
      ],
    }),
    story('asks to connect another Computer', {
      steps: [story.send({ _tag: 'ConnectOpened', open: true })],
      expect: (computers) =>
        computers.model.connecting && !computers.model.picking,
      next: [
        story('connects a fourth, which joins the others', {
          steps: [connect('Ada-Studio')],
          expect: all(
            together(
              'Ada-MacBook online',
              'Ada-Mac-mini online',
              'Build-box offline',
              'Ada-Studio online',
            ),
            summary('3 of 4 online'),
          ),
        }),
      ],
    }),
  ],
});

const changesThemTogether = story('changes a Computer among the others', {
  next: [
    story('removes Notes from the Mac mini', {
      steps: [on('ada-mac-mini').run('TurnOff', 'notes')],
      expect: addable('Ada-Mac-mini'),
      next: [
        story('opens the apps it can add', {
          steps: [openAdds('ada-mac-mini')],
          expect: offering('Ada-Mac-mini', 'Notes'),
          next: [
            story('adds Notes, and the drawer closes', {
              steps: [
                story.send({
                  _tag: 'AddChosen',
                  computer: 'ada-mac-mini',
                  plugin: 'notes',
                }),
                story.send({ _tag: 'AddConfirmed' }),
              ],
              expect: all(
                addable(),
                (computers) => computers.model.adding === null,
              ),
            }),
            story('Cloud refuses Notes, and the drawer says why', {
              steps: [installing('refused'), on('ada-mac-mini').add('notes')],
              expect: all(offering('Ada-Mac-mini', 'Notes'), ({ model }) =>
                model.writes.some(({ failed }) => failed === NOT_OFFERED),
              ),
            }),
          ],
        }),
      ],
    }),
    story('opens Library on the Mac mini, which isn’t working', {
      steps: [openApp('ada-mac-mini', 'library')],
      expect: opening('Library', 'Not working'),
      next: [
        story('stops it', {
          steps: [on('ada-mac-mini').run('Stop', 'library')],
          expect: opening('Library', 'Stopped'),
        }),
        story('puts its actions away', {
          steps: [story.send({ _tag: 'AppLeft' })],
          expect: (computers) => computers.model.opened === null,
        }),
      ],
    }),
    story('removes the Mac mini, which Cloud does not take at once', {
      next: [
        story('removes the Mac mini while Cloud is slow', {
          steps: [cloud('slow'), remove('ada-mac-mini')],
          expect: (computers) =>
            rowsOf(computers).find(({ id }) => id === 'ada-mac-mini')
              ?.removing === true,
          next: [
            story('Cloud takes it', {
              steps: [cloud('answering')],
              expect: all(
                together('Ada-MacBook online', 'Build-box offline'),
                summary('1 of 2 online'),
              ),
            }),
          ],
        }),
        story('removes the Mac mini while Cloud is down', {
          steps: [cloud('unreachable'), remove('ada-mac-mini')],
          expect: (computers) =>
            rowsOf(computers).find(({ id }) => id === 'ada-mac-mini')?.failure
              ?.reason === UNREACHABLE,
        }),
      ],
    }),
  ],
});

const refreshAsked = story.send({ _tag: 'RefreshAsked' });

const checksAgain = story('checks the Computers again', {
  next: [
    story('Cloud is slow to answer', {
      steps: [cloud('slow'), refreshAsked],
      expect: ({ state }) => state._tag === 'Refreshing',
      next: [
        story('Cloud answers', {
          steps: [cloud('answering')],
          expect: ({ state }) =>
            state._tag === 'Settled' && state.missed === null,
        }),
      ],
    }),
    story('Cloud is down', {
      steps: [cloud('unreachable'), refreshAsked],
      expect: ({ state }) =>
        state._tag === 'Settled' && state.missed === UNREACHABLE,
    }),
    story('goes offline', {
      steps: [online(false)],
      expect: (computers) =>
        computers.props?.stale === OFFLINE &&
        rowsOf(computers).every(({ online: up }) => !up),
      next: [
        story('picks the MacBook while offline', {
          steps: [pick(MACBOOK)],
          expect: all(
            showing(MACBOOK),
            line('todos', 'Last known: Ready'),
            (computers) => pageOf(computers)?.usable === false,
          ),
        }),
      ],
    }),
  ],
});

export const stories = [
  story('shows every Computer', {
    expect: all(
      together(
        'Ada-MacBook online',
        'Ada-Mac-mini online',
        'Build-box offline',
      ),
      summary('2 of 3 online'),
      addable(),
    ),
    next: [picksOne, changesThemTogether, checksAgain],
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

const theOnlyComputer = story('the only Computer changes', {
  next: [
    story('its CLI stops', {
      steps: [
        Story.control('cloud', 'StopComputer', {
          email: ADA,
          name: 'Ada-MacBook',
        }),
      ],
      expect: all(
        showing(MACBOOK),
        (computers) => pageOf(computers)?.tone === 'idle',
      ),
    }),
    story('Cloud moves ahead of the Connect it runs', {
      expect: showing(MACBOOK),
      next: [
        story('Cloud stops taking the Connect it runs', {
          steps: [
            Story.control('cloud', 'RefuseOldCli', {
              email: ADA,
              name: 'Ada-MacBook',
            }),
          ],
          expect: (computers) => pageOf(computers)?.outdated === true,
        }),
        story('Cloud publishes a newer Connect and a newer Notes', {
          about:
            'Nothing restarts by itself: the MacBook keeps running what it has until the User taps Update.',
          steps: [fallBehind(false)],
          expect: all(
            updateIs({
              required: false,
              line: 'Connect 0.9.0 and Notes ready to switch to.',
              updating: false,
            }),
            (computers) => pageOf(computers)?.usable === true,
          ),
          next: [
            story('taps Update', {
              steps: [updating('held'), updateMacbook],
              expect: updateIs({
                required: false,
                line: 'Updating…',
                updating: true,
              }),
              next: [
                story('the MacBook switches its apps', {
                  steps: [updating('quick')],
                  expect: updateIs(null),
                }),
              ],
            }),
            story('taps Update, and an app cannot switch yet', {
              steps: [updating('failing'), updateMacbook],
              expect: (computers) =>
                pageOf(computers)?.failure?.reason ===
                  'Ada-MacBook couldn’t switch its apps: notes is still saving.' &&
                pageOf(computers)?.update?.updating === false,
            }),
            story('its CLI stops before Update is tapped', {
              steps: [
                Story.control('cloud', 'StopComputer', {
                  email: ADA,
                  name: 'Ada-MacBook',
                }),
              ],
              expect: updateIs({
                required: false,
                line: 'It updates once this Computer is back online.',
                updating: false,
              }),
            }),
          ],
        }),
        story('Cloud changes how it talks to the Connect it runs', {
          about:
            'Cloud refuses the MacBook’s apps but for the update call, so its apps wait until the User taps Update.',
          steps: [fallBehind(true)],
          expect: all(
            updateIs({
              required: true,
              line: 'Cloud changed how it talks to Connect, so this Computer’s apps wait for it to update.',
              updating: false,
            }),
            (computers) =>
              pageOf(computers)?.usable === false &&
              pageOf(computers)?.tone === 'failed',
          ),
          next: [
            story('taps Update', {
              steps: [updateMacbook],
              expect: all(
                updateIs(null),
                (computers) => pageOf(computers)?.usable === true,
              ),
            }),
          ],
        }),
      ],
    }),
    story('connects a second Computer, and both show', {
      steps: [connect('Ada-Mac-mini')],
      expect: all(
        together('Ada-MacBook online', 'Ada-Mac-mini online'),
        summary('2 of 2 online'),
        addable('Ada-MacBook', 'Ada-Mac-mini'),
      ),
      next: [
        story('picks the Mac mini, which has no apps', {
          steps: [pick('ada-mac-mini')],
          expect: all(
            showing('ada-mac-mini'),
            toAdd('Todos', 'Notes', 'Library'),
          ),
        }),
      ],
    }),
  ],
});

export const emptyStories = [
  story('waits for its first Computer', {
    expect: (computers) => shown(computers)?._tag === 'None',
    next: [
      story('connects a Computer, and it shows alone', {
        steps: [connect('Ada-MacBook')],
        expect: all(
          showing(MACBOOK),
          summary(null),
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
            ],
          }),
          addingGoesWrong,
          theOnlyComputer,
        ],
      }),
    ],
  }),
];
