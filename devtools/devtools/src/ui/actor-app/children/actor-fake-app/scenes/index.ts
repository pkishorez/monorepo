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
    one._tag === 'Running' &&
    !!appOf(one) &&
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
    scene('it is removed from another tab', {
      steps: [
        server('RemoveElsewhere', {
          folder: '/Users/ada/code/kestack/apps/hybrid',
        }),
      ],
      expect: (one) => statusOf(one) === 'gone',
    }),
    scene('the DevTools Server stops answering', {
      steps: [server('StopAnswering')],
      expect: (one) =>
        statusOf(one) === 'kept' && one.data?.known?.value._tag === 'Failure',
    }),
  ],
});

export const fakeAppScenes = [connects, rebuild, trouble];

export const unbuiltScenes = [
  scene('the first build finishes', {
    steps: [server('FinishBuilds')],
    expect: (one) => one._tag === 'Running' && !!appOf(one),
  }),
  scene('the first build fails', {
    steps: [server('FailBuilds')],
    expect: (one) => one._tag === 'Failed' && !appOf(one),
    next: [
      scene('tries again and the build finishes', {
        steps: [server('FinishBuilds'), scene.send({ _tag: 'RebuildAsked' })],
        expect: (one) => one._tag === 'Running' && !!appOf(one),
      }),
    ],
  }),
  scene('cancels the first build', {
    steps: [scene.send({ _tag: 'RebuildCancelled' })],
    expect: (one) => one._tag === 'Running' && !appOf(one),
  }),
];
