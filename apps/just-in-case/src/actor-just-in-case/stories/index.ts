import { Story } from '@kestack/kabuki/fake';
import { AuthorPageLive, EnvelopePageLive, JustInCase } from '../index.ts';
import { stories as author } from '../author/actor-author/stories/index.ts';
import { stories as envelope } from '../envelope/actor-envelope/stories/index.ts';

const story = Story.for(JustInCase);
const authorPage = Story.for(AuthorPageLive);
const envelopePage = Story.for(EnvelopePageLive);

const TO_MOM =
  'Mom, if you are reading this, I ran out of time to say it in person. Thank you for every Sunday call.';

const wroteToMom = Story.control('vault', 'Wrote', {
  email: 'ada@kestack.test',
  name: 'Ada',
  to: 'Mom',
  body: TO_MOM,
});

const follows = (link: string) => story.send({ _tag: 'LinkFollowed', link });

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
    ],
  }),
  story('Opens Just in Case after Ada wrote to Mom', {
    steps: [wroteToMom],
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
    ],
  }),
  story('Opens Just in Case after Ada wrote to Mom and stopped visiting', {
    steps: [wroteToMom, Story.control('time', 'TimePasses', { days: 31 })],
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
];
