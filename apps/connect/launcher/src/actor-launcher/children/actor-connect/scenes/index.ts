import { Scene } from '@kestack/kabuki/fake';
import { Connect } from '../index.ts';

const scene = Scene.for(Connect);
const stops = Scene.control('connectProcess', 'Crash', {});

export const scenes = [
  scene('it stops by itself, and starts slowly from now on', {
    steps: [Scene.control('connectProcess', 'HoldAnswers', {}), stops],
    expect: ({ state }) =>
      state._tag === 'Failed' &&
      state.tries === 1 &&
      state.why.includes('it is broken on purpose'),
    next: [
      scene('the Launcher starts it again', {
        expect: ({ state }) => state._tag === 'Starting' && state.tries === 1,
        next: [
          scene('it starts', {
            steps: [Scene.control('connectProcess', 'LetAnswersGo', {})],
            expect: ({ state }) => state._tag === 'Running',
          }),
        ],
      }),
    ],
  }),
  scene('every start breaks', {
    steps: [Scene.control('connectProcess', 'BreakEveryStart', {}), stops],
    expect: ({ state }) => state._tag === 'Failed' && state.tries === 2,
    next: [
      scene('a start goes well again', {
        steps: [Scene.control('connectProcess', 'StartWell', {})],
        expect: ({ state }) => state._tag === 'Starting' && state.tries >= 2,
      }),
    ],
  }),
];
