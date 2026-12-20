import { Schema } from 'effect';
import { Scene } from '@kestack/kabuki/fake';
import { Server } from '../index.ts';

const scene = Scene.for(Server);

const cloudIn = Schema.decodeUnknownSync(
  Schema.Struct({
    computer: Schema.NullOr(
      Schema.Struct({
        name: Schema.String,
        status: Schema.Union([
          Schema.Struct({
            _tag: Schema.Literal('Online'),
            address: Schema.String,
          }),
          Schema.Struct({
            _tag: Schema.Literal('Offline'),
            why: Schema.String,
          }),
        ]),
      }),
    ),
  }),
);

const checksOf = (launcher: unknown) =>
  Schema.decodeUnknownSync(Schema.Struct({ checks: Schema.Finite }))(launcher)
    .checks;

const cloudKnows = (cloud: unknown) => cloudIn(cloud).computer?.status;

const addressKnown = (cloud: unknown) => {
  const status = cloudKnows(cloud);
  return status?._tag === 'Online' ? status.address : null;
};

const whyKnown = (cloud: unknown) => {
  const status = cloudKnows(cloud);
  return status?._tag === 'Offline' ? status.why : null;
};

const online = {
  expect: (
    { state }: { state: { _tag: string } },
    { cloud }: { readonly [fake: string]: unknown },
  ) =>
    state._tag === 'Online' &&
    addressKnown(cloud)?.endsWith('.trycloudflare.com') === true,
};

export const scenes = [
  scene.opens('Starts while every part answers', {
    ...online,
    next: [
      scene('the tunnel drops', {
        steps: [Scene.control('tunnel', 'Drop', {})],
        ...online,
      }),
      scene('the tunnel drops, and will not open again', {
        steps: [
          Scene.control('tunnel', 'BreakOpening', {}),
          Scene.control('tunnel', 'Drop', {}),
        ],
        expect: ({ state }, { cloud }) =>
          state._tag === 'Connecting' &&
          state.tries >= 1 &&
          addressKnown(cloud) === null &&
          whyKnown(cloud)?.includes('could not reach Cloudflare') === true,
        next: [
          scene('it opens again', {
            steps: [Scene.control('tunnel', 'OpenWell', {})],
            ...online,
          }),
        ],
      }),
      scene('Ada stops this computer, and it tells Cloud something new', {
        steps: [
          Scene.control('cloud', 'StopComputer', {}),
          Scene.control('tunnel', 'Drop', {}),
        ],
        expect: ({ state }, { launcher }) =>
          state._tag === 'Stopping' &&
          state.why.includes('stopped') &&
          checksOf(launcher) === 1,
      }),
    ],
  }),
  scene.opens('Starts while Cloud is away', {
    steps: [Scene.control('cloud', 'StopAnswering', {})],
    expect: ({ state, model }) =>
      state._tag === 'Starting' && model.tries.cloud >= 1,
    next: [
      scene('Cloud answers again', {
        steps: [Scene.control('cloud', 'AnswerAgain', {})],
        ...online,
      }),
    ],
  }),
  scene.opens('Starts while Cloud is slow to answer', {
    about:
      'Cloud holds its answer back, so the Server waits in Starting, having met only the Launcher.',
    steps: [Scene.control('cloud', 'HoldAnswers', {})],
    expect: ({ state, model }) =>
      state._tag === 'Starting' &&
      model.launcher !== null &&
      model.cloud === null &&
      model.tries.cloud === 0,
    next: [
      scene('Cloud answers', {
        steps: [Scene.control('cloud', 'LetAnswersGo', {})],
        ...online,
      }),
    ],
  }),
  scene.opens('Starts while the Launcher is away', {
    steps: [Scene.control('launcher', 'StopAnswering', {})],
    expect: ({ state, model }) =>
      state._tag === 'Starting' && model.tries.launcher >= 1,
    next: [
      scene('the Launcher answers again', {
        steps: [Scene.control('launcher', 'AnswerAgain', {})],
        ...online,
      }),
    ],
  }),
  scene.opens('Starts while the tunnel cannot open', {
    steps: [Scene.control('tunnel', 'BreakOpening', {})],
    expect: ({ state }, { cloud }) =>
      state._tag === 'Connecting' &&
      state.why !== null &&
      whyKnown(cloud) === state.why,
    next: [
      scene('it opens again', {
        steps: [Scene.control('tunnel', 'OpenWell', {})],
        ...online,
      }),
    ],
  }),
  scene.opens('Starts after Cloud released a major', {
    steps: [Scene.control('cloud', 'ReleaseMajor', {})],
    expect: ({ state }, { cloud, launcher }) =>
      state._tag === 'Outdated' &&
      state.why.includes('must be updated') &&
      whyKnown(cloud) === state.why &&
      checksOf(launcher) === 1,
  }),
  scene.opens('Starts after the Launcher released a major', {
    steps: [Scene.control('launcher', 'ReleaseMajor', {})],
    expect: ({ state }) =>
      state._tag === 'Outdated' && state.why.includes('must be updated'),
  }),
];
