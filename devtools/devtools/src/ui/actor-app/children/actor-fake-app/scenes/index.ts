import { Scene } from '@kestack/kabuki/fake';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { TabShape } from '../../actor-tab/shape.js';
import { FakeApp, appOf, statusOf } from '../index.js';

const scene = Scene.for(FakeApp);
const server = (control: string, payload: unknown = {}) =>
  Scene.control('devtoolsServer', control, payload);

const BESIDE = {
  name: 'beside-hybrid',
  app: 'hybrid',
  url: 'http://localhost:14400/fakes/hybrid/?kabuki-session=beside-hybrid&kabuki-embedded=1',
};

const leftAtIn = (
  read: InstanceOf<typeof TabShape>['data']['open']['value'] | undefined,
) =>
  read?._tag === 'Success'
    ? read.value.tabs.find(({ name }) => name === BESIDE.name)?.leftAt
    : undefined;

const connects = scene('the app beside the Panel connects', {
  steps: [server('OpenTab', BESIDE)],
  expect: (one) =>
    statusOf(one) === 'running' &&
    leftAtIn(one.children.tab?.data?.open?.value) === null,
  next: [
    scene('the app stops answering', {
      steps: [server('LoseTab', { name: BESIDE.name })],
      expect: (one) =>
        typeof leftAtIn(one.children.tab?.data?.open?.value) === 'number',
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
    scene('the DevTools Server can’t stop it', {
      steps: [server('RefuseStops'), scene.send({ _tag: 'StopAsked' })],
      expect: (one) => one._tag === 'Running' && one.model.unstopped !== null,
    }),
    scene('it stops by itself', {
      steps: [server('StopElsewhere', { folder: '/code/kestack/apps/hybrid' })],
      expect: (one) => statusOf(one) === 'gone',
    }),
    scene('the DevTools Server stops answering', {
      steps: [server('StopAnswering')],
      expect: (one) =>
        statusOf(one) === 'running' &&
        one.data?.known?.value._tag === 'Failure',
    }),
  ],
});

const stopping = scene('stops it', {
  steps: [server('HoldStops'), scene.send({ _tag: 'StopAsked' })],
  expect: (one) => one._tag === 'Stopping',
});

export const fakeAppScenes = [connects, rebuild, stopping, trouble];
