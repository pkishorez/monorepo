import { Schema } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import type { World } from '@kestack/kabuki/fake/types';
import type { Instance } from '@kestack/kabuki/types';
import {
  stories as accountStories,
  checkingVersionStories,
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

const signedOut =
  (
    accounts: ReadonlyArray<Who>,
    {
      busy = null,
      failed = null,
    }: { readonly busy?: string | null; readonly failed?: Failure | null } = {},
  ) =>
  (device: Seen) =>
    device._tag === 'SignedOut' &&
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
    tag: 'Loading' | 'Onboarding' | 'Connected' | 'Unreachable',
    expect: (device: Seen) => boolean,
  ) =>
  (device: Seen) =>
    expect(device) &&
    device._tag === 'SignedIn' &&
    device.children.account._tag === tag;

const Stored = Schema.Struct({ stored: Schema.Array(Schema.String) });

const dataOf = (world: World) =>
  Schema.decodeUnknownSync(Stored)(world.databases)
    .stored.flatMap((name) => {
      const [group, id] = name.split(':');
      return group === 'account' && id !== undefined ? [id] : [];
    })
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

const connectComputer = ({ email }: Who, name: string) =>
  Story.control('computers', 'ConnectComputer', { email, name });

const cloud = (state: 'answering' | 'slow') =>
  Story.control('computers', 'SetCloud', { cloud: state });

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
          expect: signedOut([ada]),
          next: [
            story("chooses Ada's card", {
              steps: [accountChosen(ada)],
              expect: signedIn(ada),
            }),
            story('chooses Google', {
              steps: [googleChosen],
              expect: signedOut([ada], { busy: 'google' }),
              next: [
                story('signs in as Grace', {
                  steps: [signInAs(grace)],
                  expect: signedIn(grace, [ada]),
                }),
              ],
            }),
            story('the sign-in service slows down', {
              steps: [authWorker('slow')],
              expect: signedOut([ada]),
              next: [
                story("chooses Ada's card", {
                  steps: [accountChosen(ada)],
                  expect: signedOut([ada], { busy: ada.id }),
                  next: [
                    story('the sign-in service answers', {
                      steps: [authWorker('answering')],
                      expect: signedIn(ada),
                    }),
                  ],
                }),
                story('the sign-in service goes down', {
                  steps: [authWorker('unreachable')],
                  expect: signedOut([ada]),
                  next: [
                    story("chooses Ada's card", {
                      steps: [accountChosen(ada)],
                      expect: signedOut([ada], {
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
              expect: signedOut([ada, grace]),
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
                  expect: signedOut([ada, grace]),
                  next: [
                    story("chooses Grace's card", {
                      steps: [accountChosen(grace)],
                      expect: signedOut([ada, grace], {
                        failed: { action: 'switch', reason: EXPIRED },
                      }),
                      next: [
                        story('comes back to the tab', {
                          steps: [showTab],
                          expect: signedOut([ada], {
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
    expect: signedOut([]),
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
            expect: signedOut([]),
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
        expect: signedOut([]),
      }),
    ],
  }),
];

export const stories = [
  story('Opens Connect for the first time', {
    expect: signedOut([]),
    next: [
      story('chooses Google', {
        steps: [googleChosen],
        expect: signedOut([], { busy: 'google' }),
        next: [
          story('gives up', {
            steps: [Story.control('accounts', 'Cancel', {})],
            expect: signedOut([]),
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
        expect: onAccount('Onboarding', signedIn(ada)),
        next: signedInFromAnotherTab,
      }),
      story('the sign-in service goes down', {
        steps: [authWorker('unreachable')],
        expect: signedOut([]),
        next: [
          story('chooses Google', {
            steps: [googleChosen],
            expect: signedOut([], {
              failed: { action: 'google', reason: UNREACHABLE },
            }),
            next: [
              story('the sign-in service comes back', {
                steps: [authWorker('answering')],
                expect: signedOut([], {
                  failed: { action: 'google', reason: UNREACHABLE },
                }),
                next: [
                  story('chooses Google again', {
                    steps: [googleChosen],
                    expect: signedOut([], { busy: 'google' }),
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  story('Opens Connect already signed in, with a Computer connected', {
    steps: [inAnotherTab(ada), connectComputer(ada, 'Ada-MacBook')],
    expect: onAccount('Connected', signedIn(ada)),
  }),
  story('Opens Connect already signed in, last left on Computers', {
    steps: [
      Story.control('tabs', 'LeftOn', { email: ada.email, tab: 'computers' }),
      inAnotherTab(ada),
      connectComputer(ada, 'Ada-MacBook'),
    ],
    expect: (device) =>
      onAccount('Connected', signedIn(ada))(device) &&
      device._tag === 'SignedIn' &&
      device.children.account.model.tab === 'computers',
  }),
  story('Opens Connect already signed in, last left on the App', {
    steps: [
      Story.control('tabs', 'LeftOn', { email: ada.email, tab: 'app' }),
      inAnotherTab(ada),
      connectComputer(ada, 'Ada-MacBook'),
    ],
    expect: (device) =>
      onAccount('Connected', signedIn(ada))(device) &&
      device._tag === 'SignedIn' &&
      device.children.account.model.tab === 'app' &&
      device.children.account.model.settings === 'app',
  }),
  story(
    'Opens Connect already signed in while Connect Cloud is slow to say which build is live',
    {
      steps: [
        Story.control('versions', 'SetCloud', { cloud: 'slow' }),
        inAnotherTab(ada),
        connectComputer(ada, 'Ada-MacBook'),
      ],
      expect: (device) =>
        device._tag === 'SignedIn' &&
        device.children.account._tag === 'Connected' &&
        device.children.account.children.version._tag === 'Checking',
      next: [story.child('account', checkingVersionStories)],
    },
  ),
  story('Opens Connect already signed in while Connect Cloud is slow', {
    steps: [inAnotherTab(ada), cloud('slow')],
    expect: onAccount('Loading', signedIn(ada)),
    next: [story.child('account', accountStories)],
  }),
  story('Opens Connect while the sign-in service is slow', {
    steps: [authWorker('slow')],
    expect: online(true, checking),
    next: [
      story('the sign-in service answers', {
        steps: [authWorker('answering')],
        expect: signedOut([]),
      }),
    ],
  }),
  story('Opens Connect while offline, with data Grace left here', {
    steps: [setOnline(false), authWorker('unreachable'), leaveData(grace)],
    expect: keeping([grace], online(false, checking)),
    next: [
      story('comes back online', {
        steps: [setOnline(true), authWorker('answering')],
        expect: keeping([], online(true, signedOut([]))),
      }),
    ],
  }),
  story('Opens Connect already signed in, with data Grace left here', {
    steps: [inAnotherTab(ada), leaveData(ada), leaveData(grace)],
    expect: keeping([ada], signedIn(ada)),
    next: [
      story('signs out', {
        steps: [signOutChosen],
        expect: keeping([], signedOut([])),
      }),
      story('another tab signs Grace in', {
        steps: [inAnotherTab(grace)],
        expect: keeping([ada], signedIn(grace, [ada])),
        next: [
          story('signs out of every account', {
            steps: [story.send({ _tag: 'SignOutAllChosen' })],
            expect: keeping([], signedOut([])),
          }),
        ],
      }),
      story('her sign-in ends while the tab is hidden', {
        steps: [endSignIn],
        expect: keeping([ada], signedIn(ada)),
        next: [
          story('comes back to the tab', {
            steps: [showTab],
            expect: keeping([ada], signedOut([])),
          }),
        ],
      }),
    ],
  }),
  story(
    'Opens Connect already signed in while the sign-in service is slow, with data Grace left here',
    {
      steps: [inAnotherTab(ada), leaveData(grace), authWorker('slow')],
      expect: keeping([grace], signedIn(ada, [], { verified: false })),
      next: [
        story('the sign-in service answers', {
          steps: [authWorker('answering')],
          expect: keeping([], signedIn(ada)),
        }),
        story('the sign-in service answers that her sign-in has ended', {
          steps: [endSignIn, authWorker('answering')],
          expect: keeping([], signedOut([])),
        }),
      ],
    },
  ),
];
