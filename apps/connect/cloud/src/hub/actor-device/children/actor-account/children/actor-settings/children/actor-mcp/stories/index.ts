import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Mcp } from '../index.ts';

const story = Story.for(Mcp);

type Seen = Instance<typeof Mcp>;

const cloud = (state: 'answering' | 'unreachable') =>
  Story.control('cloud', 'SetCloud', { cloud: state });

const has = (name: string, expected: boolean) => (mcp: Seen) =>
  mcp._tag === 'Listed' &&
  mcp.state.tokens.some((token) => token.name === name) === expected;

const shown = (expected: boolean) => (mcp: Seen) =>
  mcp._tag === 'Listed' && (mcp.state.shown !== null) === expected;

export const stories = [
  story('makes a token for Claude', {
    steps: [story.send({ _tag: 'CreateChosen', name: 'Claude' })],
    expect: (mcp) => has('Claude', true)(mcp) && shown(true)(mcp),
    next: [
      story('puts it away', {
        steps: [story.send({ _tag: 'TokenPutAway' })],
        expect: (mcp) => has('Claude', true)(mcp) && shown(false)(mcp),
      }),
      story('revokes it', {
        steps: [story.send({ _tag: 'RevokeChosen', id: 't2' })],
        expect: (mcp) => has('Claude', false)(mcp) && shown(false)(mcp),
      }),
    ],
  }),
  story('makes a token while Cloud is down', {
    steps: [
      cloud('unreachable'),
      story.send({ _tag: 'CreateChosen', name: 'Claude' }),
    ],
    expect: (mcp) =>
      mcp._tag === 'Listed' &&
      mcp.state.failed !== null &&
      has('Claude', false)(mcp),
  }),
];

export const unreachableStories = [
  story('Cloud answers, and tries again', {
    steps: [cloud('answering'), story.send({ _tag: 'RetryChosen' })],
    expect: (mcp) => mcp._tag === 'Listed',
  }),
];
