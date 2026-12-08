import { Story } from '@kestack/kabuki/fake';
import { Author } from '../index.ts';
import { stories as letters } from '../children/actor-letters/stories/index.ts';
import { stories as presence } from '../children/actor-presence/stories/index.ts';

const story = Story.for(Author);

const signInAs = (name: string) =>
  Story.control('signIn', 'SignInAs', {
    email: `${name.toLowerCase()}@kestack.test`,
    name,
  });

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
          author._tag === 'SignedIn' && author.state.who.name === 'Ada',
        next: [
          story.child('letters', letters),
          story.child('presence', presence),
          story('signs out', {
            steps: [story.send({ _tag: 'SignOutChosen' })],
            expect: (author) => author._tag === 'SignedOut',
          }),
        ],
      }),
    ],
  }),
];
