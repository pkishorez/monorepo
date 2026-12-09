import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Author } from '../index.ts';
import {
  invited,
  stories as letters,
} from '../children/actor-letters/stories/index.ts';
import { stories as people } from '../children/actor-people/stories/index.ts';

const story = Story.for(Author);

const signInAs = (name: string) =>
  Story.control('signIn', 'SignInAs', {
    email: `${name.toLowerCase()}@kestack.test`,
    name,
  });

type Seen = Instance<typeof Author>;

const invitesOf = (author: Seen) =>
  author._tag === 'SignedIn'
    ? (author.children.letters?.children.forYou?.data?.inbox?.value?.invites ??
      [])
    : [];

const invitedByGrace = (author: Seen) =>
  invitesOf(author)
    .map(({ name }) => name)
    .join() === 'Grace';

export const signsIn = [
  story('chooses Google', {
    steps: [story.send({ _tag: 'SignInChosen' })],
    next: [
      story('signs in as Ada', {
        steps: [signInAs('Ada')],
        expect: invitedByGrace,
        next: [story.child('letters', invited)],
      }),
    ],
  }),
];

export const stories = [
  story('chooses Google', {
    steps: [story.send({ _tag: 'SignInChosen' })],
    expect: (author) => author._tag === 'SignedOut' && author.state.busy,
    next: [
      story('gives up', {
        steps: [Story.control('signIn', 'Cancel', {})],
        expect: (author) => author._tag === 'SignedOut' && !author.state.busy,
      }),
      story('signs in as Ada', {
        steps: [signInAs('Ada')],
        expect: (author) =>
          author._tag === 'SignedIn' &&
          author.state.who.name === 'Ada' &&
          author.state.handle === 'ada',
        next: [
          story.child('letters', letters),
          story('Grace shares letters with Ada', {
            steps: [
              Story.control('vault', 'SharesLetters', {
                email: 'grace@kestack.test',
                name: 'Grace',
                with: 'ada@kestack.test',
              }),
            ],
            expect: invitedByGrace,
            next: [story.child('letters', invited)],
          }),
          story('goes to People', {
            steps: [story.send({ _tag: 'SectionChosen', section: 'People' })],
            expect: (author) =>
              author._tag === 'SignedIn' &&
              author.props?.section === 'People' &&
              author.children.people?._tag === 'Off' &&
              author.children.people.data?.places?.value?.people.length === 0,
            next: [
              story.child('people', people),
              story('shares their location, then pauses it', {
                steps: [
                  story.send('people', {
                    _tag: 'ShareChosen',
                    email: 'sam@kestack.test',
                  }),
                  story.send('people', { _tag: 'TurnOnChosen' }),
                  Story.control('geolocation', 'SetPermission', {
                    permission: 'granted',
                  }),
                  story.send('people', { _tag: 'PauseChosen' }),
                ],
                expect: (author) =>
                  author._tag === 'SignedIn' &&
                  author.children.people?._tag === 'Paused',
                next: [
                  story('signs out and back in, as a reload does', {
                    steps: [
                      story.send({ _tag: 'SignOutChosen' }),
                      story.send({ _tag: 'SignInChosen' }),
                      signInAs('Ada'),
                    ],
                    expect: (author) =>
                      author._tag === 'SignedIn' &&
                      author.children.people?._tag === 'Paused' &&
                      author.children.people.model.me === null,
                  }),
                ],
              }),
              story('goes back to Letters', {
                steps: [
                  story.send({ _tag: 'SectionChosen', section: 'Letters' }),
                ],
                expect: (author) =>
                  author._tag === 'SignedIn' &&
                  author.props?.section === 'Letters',
                next: [
                  story('signs out', {
                    steps: [story.send({ _tag: 'SignOutChosen' })],
                    expect: (author) => author._tag === 'SignedOut',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
];
