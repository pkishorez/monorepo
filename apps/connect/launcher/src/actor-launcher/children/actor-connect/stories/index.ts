import { Story } from '@kestack/kabuki/fake';
import { Connect } from '../index.ts';

const story = Story.for(Connect);
const stops = Story.control('connectProcess', 'Crash', {});

export const stories = [
  story('it stops before it is ready', {
    steps: [stops],
    expect: ({ state }) =>
      state._tag === 'Failed' &&
      state.tries === 1 &&
      state.why.includes('it is broken on purpose'),
    next: [
      story('the Launcher starts it again', {
        expect: ({ state }) => state._tag === 'Starting' && state.tries === 1,
      }),
    ],
  }),
  story('every start breaks', {
    steps: [Story.control('connectProcess', 'BreakEveryStart', {}), stops],
    expect: ({ state }) => state._tag === 'Failed' && state.tries === 2,
    next: [
      story('a start goes well again', {
        steps: [Story.control('connectProcess', 'StartWell', {})],
        expect: ({ state }) => state._tag === 'Starting' && state.tries >= 2,
      }),
    ],
  }),
];
