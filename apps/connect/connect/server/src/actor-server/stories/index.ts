import { Schema } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import { Server } from '../index.ts';

const story = Story.for(Server);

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

export const stories = [
  story('Starts while every part answers', {
    ...online,
    next: [
      story('the tunnel drops', {
        steps: [Story.control('tunnel', 'Drop', {})],
        ...online,
      }),
      story('the tunnel drops, and will not open again', {
        steps: [
          Story.control('tunnel', 'BreakOpening', {}),
          Story.control('tunnel', 'Drop', {}),
        ],
        expect: ({ state }, { cloud }) =>
          state._tag === 'Connecting' &&
          state.tries >= 1 &&
          addressKnown(cloud) === null &&
          whyKnown(cloud)?.includes('could not reach Cloudflare') === true,
        next: [
          story('it opens again', {
            steps: [Story.control('tunnel', 'OpenWell', {})],
            ...online,
          }),
        ],
      }),
      story('Ada stops this computer, and it tells Cloud something new', {
        steps: [
          Story.control('cloud', 'StopComputer', {}),
          Story.control('tunnel', 'Drop', {}),
        ],
        expect: ({ state }, { launcher }) =>
          state._tag === 'Stopping' &&
          state.why.includes('stopped') &&
          checksOf(launcher) === 1,
      }),
    ],
  }),
  story('Starts while Cloud is away', {
    steps: [Story.control('cloud', 'StopAnswering', {})],
    expect: ({ state, model }) =>
      state._tag === 'Starting' && model.tries.cloud >= 1,
    next: [
      story('Cloud answers again', {
        steps: [Story.control('cloud', 'AnswerAgain', {})],
        ...online,
      }),
    ],
  }),
  story('Starts while the Launcher is away', {
    steps: [Story.control('launcher', 'StopAnswering', {})],
    expect: ({ state, model }) =>
      state._tag === 'Starting' && model.tries.launcher >= 1,
    next: [
      story('the Launcher answers again', {
        steps: [Story.control('launcher', 'AnswerAgain', {})],
        ...online,
      }),
    ],
  }),
  story('Starts while the tunnel cannot open', {
    steps: [Story.control('tunnel', 'BreakOpening', {})],
    expect: ({ state }, { cloud }) =>
      state._tag === 'Connecting' &&
      state.why !== null &&
      whyKnown(cloud) === state.why,
    next: [
      story('it opens again', {
        steps: [Story.control('tunnel', 'OpenWell', {})],
        ...online,
      }),
    ],
  }),
  story('Starts after Cloud released a major', {
    steps: [Story.control('cloud', 'ReleaseMajor', {})],
    expect: ({ state }, { cloud, launcher }) =>
      state._tag === 'Outdated' &&
      state.why.includes('must be updated') &&
      whyKnown(cloud) === state.why &&
      checksOf(launcher) === 1,
  }),
  story('Starts after the Launcher released a major', {
    steps: [Story.control('launcher', 'ReleaseMajor', {})],
    expect: ({ state }) =>
      state._tag === 'Outdated' && state.why.includes('must be updated'),
  }),
];
