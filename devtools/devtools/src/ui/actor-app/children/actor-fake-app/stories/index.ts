import { Story } from '@kestack/kabuki/fake';
import { FakeApp, appOf, shotsOf, statusOf, tabsOf } from '../index.js';

const story = Story.for(FakeApp);
const server = (control: string, payload: unknown = {}) =>
  Story.control('devtoolsServer', control, payload);

const TAB = 'calm-otter';

const takenIn = (one: Parameters<typeof shotsOf>[0]) =>
  (shotsOf(one)?.stories ?? []).filter(({ mobile }) => mobile._tag === 'Taken')
    .length;

const pictures = story('takes pictures', {
  steps: [
    server('HoldShots'),
    story.send({ _tag: 'ShotsAsked', story: null, alone: false }),
  ],
  expect: (one) => shotsOf(one)?.taking === true && takenIn(one) === 1,
  next: [
    story('all are taken', {
      steps: [server('FinishShots')],
      expect: (one) => shotsOf(one)?.taking === false && takenIn(one) === 6,
      next: [
        story('unfolds one opening', {
          steps: [
            story.send({
              _tag: 'OpeningFolded',
              opening: 'opens-the-shop',
              isOpen: true,
            }),
          ],
          expect: (one) => one.model.unfolded.length === 1,
          next: [
            story('sees it on a desktop', {
              steps: [story.send({ _tag: 'SizeChosen', size: 'desktop' })],
              expect: (one) => one.model.size === 'desktop',
            }),
            story('takes one picture again', {
              steps: [
                server('HoldShots'),
                story.send({
                  _tag: 'ShotsAsked',
                  story: 'opens-the-shop/adds-a-mug',
                  alone: true,
                }),
              ],
              expect: (one) => takenIn(one) === 5,
            }),
            story('takes all of it again', {
              steps: [
                server('HoldShots'),
                story.send({
                  _tag: 'ShotsAsked',
                  story: 'opens-the-shop',
                  alone: false,
                }),
              ],
              expect: (one) => takenIn(one) === 2,
            }),
          ],
        }),
      ],
    }),
    story('one gives no picture', {
      steps: [server('MissShots')],
      expect: (one) => takenIn(one) === 5,
    }),
    story('stops', {
      steps: [story.send({ _tag: 'ShotsEndAsked' })],
      expect: (one) => shotsOf(one)?.taking === false && takenIn(one) === 1,
    }),
  ],
});

const rebuild = story('rebuilds it', {
  steps: [server('HoldBuilds'), story.send({ _tag: 'RebuildAsked' })],
  expect: (one) =>
    one._tag === 'Rebuilding' && one.state.line !== '' && !!appOf(one),
  next: [
    story('the build finishes', {
      steps: [server('FinishBuilds')],
      expect: (one) => one._tag === 'Running' && !!appOf(one),
    }),
    story('the build fails', {
      steps: [server('FailBuilds')],
      expect: (one) => one._tag === 'Failed' && !!appOf(one),
      next: [
        story('puts the failure away', {
          steps: [story.send({ _tag: 'Dismissed' })],
          expect: (one) => one._tag === 'Running',
        }),
      ],
    }),
    story('cancels', {
      steps: [story.send({ _tag: 'RebuildCancelled' })],
      expect: (one) => one._tag === 'Running',
    }),
  ],
});

const trouble = story('something goes wrong', {
  next: [
    story('no picture can be taken', {
      steps: [
        server('RefuseShots'),
        story.send({ _tag: 'ShotsAsked', story: null, alone: false }),
      ],
      expect: (one) => typeof shotsOf(one)?.refused === 'string',
    }),
    story('the DevTools Server can’t stop it', {
      steps: [server('RefuseStops'), story.send({ _tag: 'StopAsked' })],
      expect: (one) => one._tag === 'Running' && one.model.unstopped !== null,
    }),
    story('it stops by itself', {
      steps: [server('StopElsewhere', { folder: '/code/kestack/apps/hybrid' })],
      expect: (one) => statusOf(one) === 'gone',
    }),
  ],
});

const tab = story('controls the tab it is open in', {
  steps: [story.send({ _tag: 'TabOpened', name: TAB })],
  expect: (one) => tabsOf(one).length === 1,
  next: [
    story('the tab closes', {
      steps: [server('CloseTab', { name: TAB })],
      expect: (one) => tabsOf(one).length === 0,
    }),
    story('the tab stops answering', {
      steps: [server('LoseTab', { name: TAB })],
      expect: (one) => tabsOf(one)[0]?.leftAt !== null,
    }),
    story('goes back to the app', {
      steps: [story.send({ _tag: 'WentBack' })],
    }),
  ],
});

const stopping = story('stops it', {
  steps: [server('HoldStops'), story.send({ _tag: 'StopAsked' })],
  expect: (one) => one._tag === 'Stopping',
});

export const fakeAppStories = [tab, pictures, rebuild, stopping, trouble];
