import { Story } from '@kestack/kabuki/fake';
import {
  AuthorPageLive,
  EnvelopePageLive,
  JustInCase,
  ProfilePageLive,
} from '../index.ts';
import {
  stories as author,
  signsIn,
} from '../author/actor-author/stories/index.ts';
import { stories as envelope } from '../envelope/actor-envelope/stories/index.ts';
import {
  stories as profile,
  unreachable,
} from '../profile/actor-profile/stories/index.ts';

const story = Story.for(JustInCase);
const authorPage = Story.for(AuthorPageLive);
const envelopePage = Story.for(EnvelopePageLive);
const profilePage = Story.for(ProfilePageLive);

const TO_MOM =
  'Mom, if you are reading this, I ran out of time to say it in person. Thank you for every Sunday call.';

const TO_ANYONE =
  'To whoever finds this: be kind to the people who are still learning.';

const adaWrote = (
  to: string,
  body: string,
  { opensInDays = 365, shown = false } = {},
) =>
  Story.control('vault', 'Wrote', {
    email: 'ada@kestack.test',
    name: 'Ada',
    to,
    body,
    opensInDays,
    public: shown,
    recipients: [],
  });

const follows = (link: string) => story.send({ _tag: 'LinkFollowed', link });

const visits = (handle: string) => story.send({ _tag: 'PageFollowed', handle });

export const stories = [
  story('Opens Just in Case for the first time', {
    expect: (app) => app.children.Author?.children.author?._tag === 'SignedOut',
    next: [
      story.child('Author', [
        authorPage('sees the welcome', {
          next: [authorPage.child('author', author)],
        }),
      ]),
      story('follows a link nobody made', {
        steps: [follows('nobody-to-anyone')],
        expect: (app) =>
          app.children.Envelope?.children.envelope?._tag === 'Missing',
      }),
      story('visits a public page nobody has', {
        steps: [visits('nobody')],
        expect: (app) =>
          app.children.Profile?.children.profile?._tag === 'Missing',
      }),
    ],
  }),
  story('Opens Just in Case after Ada wrote to Mom', {
    steps: [adaWrote('Mom', TO_MOM)],
    expect: (app) => app.children.Author?.children.author?._tag === 'SignedOut',
    next: [
      story('follows Mom’s link', {
        steps: [follows('ada-to-mom')],
        expect: (app) =>
          app.children.Envelope?.children.envelope?._tag === 'Sealed',
        next: [
          story.child('Envelope', [
            envelopePage('sees it sealed', {
              next: [envelopePage.child('envelope', envelope)],
            }),
          ]),
        ],
      }),
      story('visits Ada’s public page', {
        steps: [visits('ada')],
        expect: (app) =>
          app.children.Profile?.children.profile?._tag === 'Missing',
      }),
    ],
  }),
  story('Opens Just in Case after Grace shared letters with Ada', {
    steps: [
      Story.control('vault', 'SharesLetters', {
        email: 'grace@kestack.test',
        name: 'Grace',
        with: 'ada@kestack.test',
      }),
    ],
    expect: (app) => app.children.Author?.children.author?._tag === 'SignedOut',
    next: [
      story.child('Author', [
        authorPage('sees the welcome', {
          next: [authorPage.child('author', signsIn)],
        }),
      ]),
    ],
  }),
  story('Opens Just in Case a year after Ada wrote to Mom', {
    steps: [
      adaWrote('Mom', TO_MOM),
      Story.control('time', 'TimePasses', { days: 366 }),
    ],
    expect: (app) => app.children.Author?.children.author?._tag === 'SignedOut',
    next: [
      story('follows Mom’s link', {
        steps: [follows('ada-to-mom')],
        expect: (app) => {
          const opened = app.children.Envelope?.children.envelope;
          return opened?._tag === 'Open' && opened.state.body === TO_MOM;
        },
      }),
    ],
  }),
  story('Opens Just in Case after Ada made two letters public', {
    steps: [
      adaWrote('whoever finds this', TO_ANYONE, {
        opensInDays: 0,
        shown: true,
      }),
      adaWrote('my children', 'Not yet.', { opensInDays: 3650, shown: true }),
      adaWrote('Mom', TO_MOM),
    ],
    expect: (app) => app.children.Author?.children.author?._tag === 'SignedOut',
    next: [
      story('visits Ada’s public page', {
        steps: [visits('ada')],
        expect: (app) => {
          const page = app.children.Profile?.children.profile;
          return (
            page?._tag === 'Shown' &&
            page.state.profile.name === 'Ada' &&
            page.state.profile.letters
              .map((letter) =>
                letter._tag === 'Opened'
                  ? `${letter.to}: ${letter.body}`
                  : `${letter.to}: sealed`,
              )
              .join('\n') ===
              `whoever finds this: ${TO_ANYONE}\nmy children: sealed`
          );
        },
        next: [
          story.child('Profile', [
            profilePage('sees one letter open and one sealed', {
              next: [profilePage.child('profile', profile)],
            }),
          ]),
        ],
      }),
      story('the vault goes down', {
        steps: [Story.control('vault', 'SetVault', { vault: 'unreachable' })],
        next: [
          story('visits Ada’s public page', {
            steps: [visits('ada')],
            expect: (app) =>
              app.children.Profile?.children.profile?._tag === 'Unreachable',
            next: [
              story.child('Profile', [
                profilePage('sees it can’t be reached', {
                  next: [profilePage.child('profile', unreachable)],
                }),
              ]),
            ],
          }),
        ],
      }),
    ],
  }),
];
