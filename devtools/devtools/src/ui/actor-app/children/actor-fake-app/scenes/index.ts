import { Scene } from '@kestack/kabuki/fake';
import { FakeApp, appOf, shotsOf, statusOf, tabsOf } from '../index.js';

const scene = Scene.for(FakeApp);
const server = (control: string, payload: unknown = {}) =>
  Scene.control('devtoolsServer', control, payload);

const TAB = 'calm-otter';

const takenIn = (one: Parameters<typeof shotsOf>[0]) =>
  (shotsOf(one)?.scenes ?? []).filter(({ mobile }) => mobile._tag === 'Taken')
    .length;

const pictures = scene('takes pictures', {
  steps: [
    server('HoldShots'),
    scene.send({ _tag: 'ShotsAsked', scene: null, alone: false }),
  ],
  expect: (one) => shotsOf(one)?.taking === true && takenIn(one) === 1,
  next: [
    scene('all are taken', {
      steps: [server('FinishShots')],
      expect: (one) => shotsOf(one)?.taking === false && takenIn(one) === 8,
      next: [
        scene('unfolds one opening', {
          steps: [
            scene.send({
              _tag: 'OpeningFolded',
              opening: 'opens-the-shop',
              isOpen: true,
            }),
          ],
          expect: (one) => one.model.unfolded.length === 1,
          next: [
            scene('sees it on a desktop', {
              steps: [scene.send({ _tag: 'SizeChosen', size: 'desktop' })],
              expect: (one) => one.model.size === 'desktop',
            }),
            scene('takes one picture again', {
              steps: [
                server('HoldShots'),
                scene.send({
                  _tag: 'ShotsAsked',
                  scene: 'opens-the-shop/adds-a-mug',
                  alone: true,
                }),
              ],
              expect: (one) => takenIn(one) === 7,
            }),
            scene('takes all of it again', {
              steps: [
                server('HoldShots'),
                scene.send({
                  _tag: 'ShotsAsked',
                  scene: 'opens-the-shop',
                  alone: false,
                }),
              ],
              expect: (one) => takenIn(one) === 4,
            }),
          ],
        }),
      ],
    }),
    scene('one gives no picture', {
      steps: [server('MissShots')],
      expect: (one) => takenIn(one) === 7,
    }),
    scene('stops', {
      steps: [scene.send({ _tag: 'ShotsEndAsked' })],
      expect: (one) => shotsOf(one)?.taking === false && takenIn(one) === 1,
    }),
  ],
});

const rebuild = scene('rebuilds it', {
  steps: [server('HoldBuilds'), scene.send({ _tag: 'RebuildAsked' })],
  expect: (one) =>
    one._tag === 'Rebuilding' && one.state.line !== '' && !!appOf(one),
  next: [
    scene('the build finishes', {
      steps: [server('FinishBuilds')],
      expect: (one) => one._tag === 'Running' && !!appOf(one),
    }),
    scene('the build fails', {
      steps: [server('FailBuilds')],
      expect: (one) => one._tag === 'Failed' && !!appOf(one),
      next: [
        scene('puts the failure away', {
          steps: [scene.send({ _tag: 'Dismissed' })],
          expect: (one) => one._tag === 'Running',
        }),
      ],
    }),
    scene('cancels', {
      steps: [scene.send({ _tag: 'RebuildCancelled' })],
      expect: (one) => one._tag === 'Running',
    }),
  ],
});

const trouble = scene('something goes wrong', {
  next: [
    scene('no picture can be taken', {
      steps: [
        server('RefuseShots'),
        scene.send({ _tag: 'ShotsAsked', scene: null, alone: false }),
      ],
      expect: (one) => typeof shotsOf(one)?.refused === 'string',
    }),
    scene('the DevTools Server can’t stop it', {
      steps: [server('RefuseStops'), scene.send({ _tag: 'StopAsked' })],
      expect: (one) => one._tag === 'Running' && one.model.unstopped !== null,
    }),
    scene('it stops by itself', {
      steps: [server('StopElsewhere', { folder: '/code/kestack/apps/hybrid' })],
      expect: (one) => statusOf(one) === 'gone',
    }),
  ],
});

const tab = scene('controls the tab it is open in', {
  steps: [scene.send({ _tag: 'TabOpened', name: TAB })],
  expect: (one) => tabsOf(one).length === 1,
  next: [
    scene('the tab closes', {
      steps: [server('CloseTab', { name: TAB })],
      expect: (one) => tabsOf(one).length === 0,
    }),
    scene('the tab stops answering', {
      steps: [server('LoseTab', { name: TAB })],
      expect: (one) => tabsOf(one)[0]?.leftAt !== null,
    }),
    scene('goes back to the app', {
      steps: [scene.send({ _tag: 'WentBack' })],
    }),
  ],
});

const stopping = scene('stops it', {
  steps: [server('HoldStops'), scene.send({ _tag: 'StopAsked' })],
  expect: (one) => one._tag === 'Stopping',
});

export const fakeAppScenes = [tab, pictures, rebuild, stopping, trouble];
