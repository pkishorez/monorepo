import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import type { SessionState } from '../../../tables.ts';
import { Bot } from '../index.ts';

const story = Story.for(Bot);

type Seen = Instance<typeof Bot>;

const stateOf = (bot: string) => (seen: Seen) =>
  seen.model?.sessions.find((session) => session.bot === bot)?.state;

const both = (digest: SessionState, tidy: SessionState) => (seen: Seen) =>
  seen.state._tag === 'Open' &&
  stateOf('digest')(seen) === digest &&
  stateOf('tidy')(seen) === tidy;

const control = (name: string, payload: object = {}) =>
  Story.control('computer', name, payload);

export const stories = [
  story('Opens Bot after missing this morning’s runs', {
    expect: (seen) =>
      both('done', 'waiting')(seen) &&
      seen.model?.approvals.some((approval) => approval.state === 'waiting') ===
        true,
  }),
  story('Opens Bot while Claude is slow', {
    steps: [control('ClaudeSlowsDown', { slow: true })],
    expect: (seen) => stateOf('digest')(seen) === 'running',
    next: [
      story('Claude catches up', {
        steps: [control('ClaudeSlowsDown', { slow: false })],
        expect: both('done', 'waiting'),
      }),
    ],
  }),
  story('Opens Bot while its disk is slow', {
    steps: [control('DiskSlowsDown', { slow: true })],
    expect: (seen) => seen.state._tag === 'Opening',
    next: [
      story('the disk catches up', {
        steps: [control('DiskSlowsDown', { slow: false })],
        expect: both('done', 'waiting'),
      }),
    ],
  }),
  story('Opens Bot on a disk it can’t read', {
    steps: [control('DiskBreaks')],
    expect: (seen) =>
      seen.state._tag === 'Failed' &&
      seen.state.why.startsWith('Its table cannot be read'),
  }),
  story('Opens Bot while Claude is signed out', {
    steps: [control('ClaudeSignsOut')],
    expect: both('failed', 'failed'),
  }),
  story('Opens Bot while Connect’s Cloud can’t be reached', {
    steps: [control('CloudGoesAway')],
    expect: (seen) =>
      seen.state._tag === 'Open' &&
      ['digest', 'tidy'].every((bot) => {
        const state = stateOf(bot)(seen);
        return state === 'done' || state === 'failed';
      }),
  }),
];
