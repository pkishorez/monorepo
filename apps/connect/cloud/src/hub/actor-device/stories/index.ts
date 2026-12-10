import { Schema } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import type { World } from '@kestack/kabuki/fake/types';
import type { Instance } from '@kestack/kabuki/types';
import {
  accountIs,
  stories as accountStories,
  checkingVersionStories,
  doorStories,
  furnishedStories,
  slowDoorStories,
} from '../children/actor-account/stories/index.ts';
import { Device } from '../index.ts';
import type { Failure, Who } from '../logic/shared/index.ts';

const story = Story.for(Device);

type Seen = Instance<typeof Device>;

const person = (id: string, name: string): Who => ({
  id,
  name,
  email: `${name.toLowerCase()}@kestack.test`,
  image: null,
});

const ada = person('local_YWRhQGtlc3RhY2sudGVzdA', 'Ada');
const grace = person('local_Z3JhY2VAa2VzdGFjay50ZXN0', 'Grace');
const cleo = person('local_Y2xlb0BrZXN0YWNrLnRlc3Q', 'Cleo');

const UNREACHABLE =
  'Could not reach the sign-in service at https://auth.sign-in.fake. Check your connection and try again.';
const EXPIRED = 'That account is not signed in on this browser.';

const ids = (list: ReadonlyArray<Who>) =>
  list.map(({ id, name }) => `${id} ${name}`).join();

const signingIn =
  (
    accounts: ReadonlyArray<Who>,
    {
      busy = null,
      failed = null,
    }: { readonly busy?: string | null; readonly failed?: Failure | null } = {},
  ) =>
  (device: Seen) =>
    device._tag === 'SigningIn' &&
    ids(device.state.accounts) === ids(accounts) &&
    device.state.busy === busy &&
    device.state.failed?.action === failed?.action &&
    device.state.failed?.reason === failed?.reason;

const signedIn =
  (
    active: Who,
    others: ReadonlyArray<Who> = [],
    {
      verified = true,
      busy = null,
      failed = null,
    }: {
      readonly verified?: boolean;
      readonly busy?: string | null;
      readonly failed?: Failure | null;
    } = {},
  ) =>
  (device: Seen) =>
    device._tag === 'SignedIn' &&
    ids([device.state.active]) === ids([active]) &&
    ids(device.state.others) === ids(others) &&
    device.state.verified === verified &&
    device.state.busy === busy &&
    device.state.failed?.action === failed?.action &&
    device.state.failed?.reason === failed?.reason;

const online =
  (value: boolean, expect: (device: Seen) => boolean) => (device: Seen) =>
    expect(device) && device.data?.online?.value === value;

const checking = (device: Seen) => device._tag === 'Checking';

const onAccount =
  (
    tag: 'Loading' | 'Listed' | 'Unreachable',
    expect: (device: Seen) => boolean,
  ) =>
  (device: Seen) =>
    expect(device) &&
    device._tag === 'SignedIn' &&
    accountIs(tag)(device.children.account);

const Stored = Schema.Struct({ stored: Schema.Array(Schema.String) });

const LISTING = 'replica/listing·';

const Delivered = Schema.Struct({
  delivered: Schema.Array(
    Schema.Struct({ plugin: Schema.String, plan: Schema.Unknown }),
  ),
});

const AccountsPlan = Schema.Struct({ _tag: Schema.Literal('Accounts') });

const delivered =
  (
    plans: ReadonlyArray<readonly [string, ReadonlyArray<Who>]>,
    expect: (device: Seen, world: World) => boolean,
  ) =>
  (device: Seen, world: World) =>
    expect(device, world) &&
    Schema.decodeUnknownSync(Delivered)(world.doors)
      .delivered.filter(({ plan }) => Schema.is(AccountsPlan)(plan))
      .map(({ plugin, plan }) => `${plugin} ${JSON.stringify(plan)}`)
      .join() ===
      plans
        .map(
          ([plugin, keep]) =>
            `${plugin} ${JSON.stringify({ _tag: 'Accounts', keep: keep.map(({ id }) => id).sort() })}`,
        )
        .join();

const openedBefore = ({ email }: Who, app: string) =>
  Story.control('doors', 'OpenedBefore', { email, app });

const dataOf = (world: World) =>
  Schema.decodeUnknownSync(Stored)(world.databases)
    .stored.flatMap((name) =>
      name.startsWith(LISTING) ? [name.slice(LISTING.length)] : [],
    )
    .sort()
    .join();

const keeping =
  (data: ReadonlyArray<Who>, expect: (device: Seen) => boolean) =>
  (device: Seen, world: World) =>
    expect(device) &&
    dataOf(world) ===
      data
        .map(({ id }) => id)
        .sort()
        .join();

const leaveData = ({ email }: Who) =>
  Story.control('databases', 'LeaveData', { email });

const signInAs = ({ email, name }: Who) =>
  Story.control('accounts', 'SignInAs', { email, name });

const inAnotherTab = ({ email, name }: Who) =>
  Story.control('accounts', 'SignInInAnotherTab', { email, name });

const authWorker = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('accounts', 'SetAuthWorker', { authWorker: state });

const setOnline = (value: boolean) =>
  Story.control('network', 'SetOnline', { online: value });

const connectComputer = (
  { email }: Who,
  name: string,
  kind: 'mac' | 'linux' = 'mac',
) => Story.control('cloud', 'ConnectComputer', { email, name, kind });

const APPS = ['todos', 'bookmarks', 'video'];

const addApps = ({ email }: Who) =>
  APPS.map((app) =>
    Story.control('cloud', 'AddApp', {
      email,
      source: `github.com/pkishorez/monorepo#${app}`,
    }),
  );

const cloud = (state: 'answering' | 'slow') =>
  Story.control('cloud', 'SetCloud', { cloud: state });

const TODOS_DOOR = 'https://todos-plugin.kishore.app/';

const openFrom = (url: string) => Story.control('pages', 'OpenFrom', { url });

const Opened = Schema.Struct({ opened: Schema.NullOr(Schema.String) });

const opened = (url: string | null) => (world: World) =>
  Schema.decodeUnknownSync(Opened)(world.pages).opened === url;

const endSignIn = Story.control('accounts', 'EndSignIn', {});
const showTab = Story.control('accounts', 'ShowTab', {});
const googleChosen = story.send({ _tag: 'GoogleChosen' });
const signOutChosen = story.send({ _tag: 'SignOutChosen' });
const accountChosen = (who: Who) =>
  story.send({ _tag: 'AccountChosen', id: who.id });

const graceSignedIn = story('another tab signs Grace in', {
  steps: [inAnotherTab(grace)],
  expect: signedIn(grace, [ada]),
  next: [
    story('Grace signs out', {
      steps: [signOutChosen],
      expect: signedIn(ada),
    }),
    story("Grace's sign-in ends while the tab is hidden", {
      steps: [endSignIn],
      expect: signedIn(grace, [ada]),
      next: [
        story('comes back to the tab', {
          steps: [showTab],
          expect: signingIn([ada]),
          next: [
            story("chooses Ada's card", {
              steps: [accountChosen(ada)],
              expect: signedIn(ada),
            }),
            story('chooses Google', {
              steps: [googleChosen],
              expect: signingIn([ada], { busy: 'google' }),
              next: [
                story('signs in as Grace', {
                  steps: [signInAs(grace)],
                  expect: signedIn(grace, [ada]),
                }),
              ],
            }),
            story('the sign-in service slows down', {
              steps: [authWorker('slow')],
              expect: signingIn([ada]),
              next: [
                story("chooses Ada's card", {
                  steps: [accountChosen(ada)],
                  expect: signingIn([ada], { busy: ada.id }),
                  next: [
                    story('the sign-in service answers', {
                      steps: [authWorker('answering')],
                      expect: signedIn(ada),
                    }),
                  ],
                }),
                story('the sign-in service goes down', {
                  steps: [authWorker('unreachable')],
                  expect: signingIn([ada]),
                  next: [
                    story("chooses Ada's card", {
                      steps: [accountChosen(ada)],
                      expect: signingIn([ada], {
                        failed: { action: 'switch', reason: UNREACHABLE },
                      }),
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
    story('another tab signs Cleo in', {
      steps: [inAnotherTab(cleo)],
      expect: signedIn(cleo, [ada, grace]),
      next: [
        story("chooses Grace's account", {
          steps: [accountChosen(grace)],
          expect: signedIn(grace, [ada, cleo]),
        }),
        story('the sign-in service goes down', {
          steps: [authWorker('unreachable')],
          expect: signedIn(cleo, [ada, grace]),
          next: [
            story("chooses Grace's account", {
              steps: [accountChosen(grace)],
              expect: signedIn(cleo, [ada, grace], {
                failed: { action: 'switch', reason: UNREACHABLE },
              }),
            }),
          ],
        }),
        story("Cleo's sign-in ends while the tab is hidden", {
          steps: [endSignIn],
          expect: signedIn(cleo, [ada, grace]),
          next: [
            story('comes back to the tab', {
              steps: [showTab],
              expect: signingIn([ada, grace]),
              next: [
                story("chooses Grace's card", {
                  steps: [accountChosen(grace)],
                  expect: signedIn(grace, [ada]),
                }),
                story("Grace's sign-in ends too", {
                  steps: [
                    Story.control('accounts', 'EndSignInOf', {
                      email: grace.email,
                    }),
                  ],
                  expect: signingIn([ada, grace]),
                  next: [
                    story("chooses Grace's card", {
                      steps: [accountChosen(grace)],
                      expect: signingIn([ada, grace], {
                        failed: { action: 'switch', reason: EXPIRED },
                      }),
                      next: [
                        story('comes back to the tab', {
                          steps: [showTab],
                          expect: signingIn([ada], {
                            failed: { action: 'switch', reason: EXPIRED },
                          }),
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  ],
});

const signedInWithGoogle = [
  story('signs out', {
    steps: [signOutChosen],
    expect: signingIn([]),
  }),
  story('the sign-in service slows down', {
    steps: [authWorker('slow')],
    expect: signedIn(ada),
    next: [
      story('signs out', {
        steps: [signOutChosen],
        expect: signedIn(ada, [], { busy: ada.id }),
        next: [
          story('the sign-in service answers', {
            steps: [authWorker('answering')],
            expect: signingIn([]),
          }),
        ],
      }),
      story('the sign-in service goes down', {
        steps: [authWorker('unreachable')],
        expect: signedIn(ada),
        next: [
          story('signs out', {
            steps: [signOutChosen],
            expect: signedIn(ada),
          }),
        ],
      }),
    ],
  }),
  graceSignedIn,
];

const signedInFromAnotherTab = [
  story('chooses to add another account', {
    steps: [googleChosen],
    expect: signedIn(ada, [], { busy: 'google' }),
    next: [
      story('signs in as Grace', {
        steps: [signInAs(grace)],
        expect: signedIn(grace, [ada]),
      }),
    ],
  }),
  story('goes offline', {
    steps: [setOnline(false)],
    expect: online(false, signedIn(ada)),
    next: [
      story('comes back online', {
        steps: [setOnline(true)],
        expect: online(true, signedIn(ada)),
      }),
    ],
  }),
  story('her sign-in ends while the tab is hidden', {
    steps: [endSignIn],
    expect: signedIn(ada),
    next: [
      story('comes back to the tab', {
        steps: [showTab],
        expect: signingIn([]),
      }),
    ],
  }),
];

export const stories = [
  story('Opens Connect for the first time', {
    expect: signingIn([]),
    next: [
      story('chooses Google', {
        steps: [googleChosen],
        expect: signingIn([], { busy: 'google' }),
        next: [
          story('gives up', {
            steps: [Story.control('accounts', 'Cancel', {})],
            expect: signingIn([]),
          }),
          story('signs in as Ada', {
            steps: [signInAs(ada)],
            expect: signedIn(ada),
            next: signedInWithGoogle,
          }),
        ],
      }),
      story('another tab signs Ada in', {
        steps: [inAnotherTab(ada)],
        expect: onAccount('Listed', signedIn(ada)),
        next: signedInFromAnotherTab,
      }),
      story('the sign-in service goes down', {
        steps: [authWorker('unreachable')],
        expect: signingIn([]),
        next: [
          story('chooses Google', {
            steps: [googleChosen],
            expect: signingIn([], {
              failed: { action: 'google', reason: UNREACHABLE },
            }),
            next: [
              story('the sign-in service comes back', {
                steps: [authWorker('answering')],
                expect: signingIn([], {
                  failed: { action: 'google', reason: UNREACHABLE },
                }),
                next: [
                  story('chooses Google again', {
                    steps: [googleChosen],
                    expect: signingIn([], { busy: 'google' }),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  story(
    'Opens Connect already signed in, with three Computers, one of them offline',
    {
      steps: [
        inAnotherTab(ada),
        ...addApps(ada),
        connectComputer(ada, 'Ada-MacBook'),
        connectComputer(ada, 'Ada-Mac-mini'),
        connectComputer(ada, 'Build-box', 'linux'),
        Story.control('cloud', 'StopComputer', {
          email: ada.email,
          name: 'Build-box',
        }),
        Story.control('cloud', 'ReportStatus', {
          email: ada.email,
          computer: 'Ada-Mac-mini',
          plugin: 'video',
          status: 'Failed',
          line: 'yt-dlp is missing: brew install yt-dlp',
        }),
        Story.control('cloud', 'ReportStatus', {
          email: ada.email,
          computer: 'Ada-MacBook',
          plugin: 'bookmarks',
          status: 'Starting',
          line: 'Migrating',
        }),
        Story.control('cloud', 'HoldUpdate', {
          email: ada.email,
          computer: 'Ada-MacBook',
          plugin: 'todos',
          update:
            "1.3.0 not taken: it can't read the data todos keeps here (todo: field done removed); run ke-connect update todos --force to take it and set that data aside",
        }),
        Story.control('cloud', 'MakeToken', {
          email: ada.email,
          name: 'Claude Code',
        }),
      ],
      expect: onAccount('Listed', signedIn(ada)),
      next: [story.child('account', furnishedStories)],
    },
  ),
  story(
    'Opens Connect already signed in, having opened Todos and Bookmarks before, with two Computers',
    {
      steps: [
        inAnotherTab(ada),
        ...addApps(ada),
        connectComputer(ada, 'Ada-MacBook'),
        connectComputer(ada, 'Ada-Mac-mini'),
        openedBefore(ada, 'todos'),
        openedBefore(ada, 'bookmarks'),
      ],
      expect: onAccount('Listed', signedIn(ada)),
      next: [story.child('account', doorStories)],
    },
  ),
  story(
    'Opens Connect signed in as Ada and Grace, each having opened Todos before',
    {
      steps: [
        inAnotherTab(grace),
        inAnotherTab(ada),
        leaveData(ada),
        leaveData(grace),
        openedBefore(ada, 'todos'),
        openedBefore(grace, 'todos'),
      ],
      expect: keeping([ada, grace], signedIn(ada, [grace])),
      next: [
        story('signs Ada out', {
          steps: [signOutChosen],
          expect: delivered(
            [['todos', [grace]]],
            keeping([grace], signedIn(grace)),
          ),
          next: [
            story('signs out of every account', {
              steps: [story.send({ _tag: 'SignOutAllChosen' })],
              expect: delivered(
                [
                  ['todos', [grace]],
                  ['todos', []],
                ],
                keeping([], signingIn([])),
              ),
            }),
          ],
        }),
      ],
    },
  ),
  story(
    'Opens Connect already signed in while Cloud is slow to say which build is live',
    {
      steps: [
        Story.control('versions', 'SetCloud', { cloud: 'slow' }),
        inAnotherTab(ada),
        ...addApps(ada),
        connectComputer(ada, 'Ada-MacBook'),
      ],
      expect: onAccount('Listed', signedIn(ada)),
      next: [story.child('account', checkingVersionStories)],
    },
  ),
  story('Opens Connect already signed in while app doors are slow', {
    steps: [
      inAnotherTab(ada),
      ...addApps(ada),
      connectComputer(ada, 'Ada-MacBook'),
      Story.control('pages', 'SetPageHost', { host: 'slow' }),
    ],
    expect: onAccount('Listed', signedIn(ada)),
    next: [story.child('account', slowDoorStories)],
  }),
  story('Opens Connect already signed in while Cloud is slow', {
    steps: [inAnotherTab(ada), cloud('slow')],
    expect: onAccount('Loading', signedIn(ada)),
    next: [story.child('account', accountStories)],
  }),
  story('Opens Connect from the Todos door, signed out', {
    steps: [openFrom(TODOS_DOOR)],
    expect: (device, world) => signingIn([])(device) && opened(null)(world),
    next: [
      story('chooses Google, and signs in as Ada', {
        steps: [googleChosen, signInAs(ada)],
        expect: (device, world) =>
          signedIn(ada)(device) && opened(TODOS_DOOR)(world),
      }),
    ],
  }),
  story('Opens Connect from a door of another stage, already signed in', {
    steps: [
      openFrom('https://todos-plugin-pr7.kishore.app/'),
      inAnotherTab(ada),
    ],
    expect: (device, world) => signedIn(ada)(device) && opened(null)(world),
  }),
  story('Opens Connect from a page on another site, already signed in', {
    steps: [openFrom('https://todos-plugin.evil.example/'), inAnotherTab(ada)],
    expect: (device, world) => signedIn(ada)(device) && opened(null)(world),
  }),
  story('Opens Connect while the sign-in service is slow', {
    steps: [authWorker('slow')],
    expect: online(true, checking),
    next: [
      story('the sign-in service answers', {
        steps: [authWorker('answering')],
        expect: signingIn([]),
      }),
    ],
  }),
  story('Opens Connect while offline, with data Grace left here', {
    steps: [setOnline(false), authWorker('unreachable'), leaveData(grace)],
    expect: keeping([grace], online(false, checking)),
    next: [
      story('comes back online', {
        steps: [setOnline(true), authWorker('answering')],
        expect: keeping([], online(true, signingIn([]))),
      }),
    ],
  }),
  story('Opens Connect already signed in, with data Grace left here', {
    steps: [inAnotherTab(ada), leaveData(ada), leaveData(grace)],
    expect: keeping([ada], signedIn(ada)),
    next: [
      story('signs out', {
        steps: [signOutChosen],
        expect: keeping([], signingIn([])),
      }),
      story('another tab signs Grace in', {
        steps: [inAnotherTab(grace)],
        expect: keeping([ada], signedIn(grace, [ada])),
        next: [
          story('signs out of every account', {
            steps: [story.send({ _tag: 'SignOutAllChosen' })],
            expect: keeping([], signingIn([])),
          }),
        ],
      }),
      story('her sign-in ends while the tab is hidden', {
        steps: [endSignIn],
        expect: keeping([ada], signedIn(ada)),
        next: [
          story('comes back to the tab', {
            steps: [showTab],
            expect: keeping([ada], signingIn([])),
          }),
        ],
      }),
    ],
  }),
  story(
    'Opens Connect already signed in while the sign-in service is slow, with data Grace left here',
    {
      steps: [inAnotherTab(ada), leaveData(grace), authWorker('slow')],
      expect: keeping([ada, grace], signedIn(ada, [], { verified: false })),
      next: [
        story('the sign-in service answers', {
          steps: [authWorker('answering')],
          expect: keeping([ada], signedIn(ada)),
        }),
        story('the sign-in service answers that her sign-in has ended', {
          steps: [endSignIn, authWorker('answering')],
          expect: keeping([], signingIn([])),
        }),
      ],
    },
  ),
];
