import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Presence } from '../index.ts';
import { isOpen } from '../../../../../../server/rpc/contract/index.ts';

const story = Story.for(Presence);

type Seen = Instance<typeof Presence>;

const pulseOf = (presence: Seen) => presence.data?.seen?.value.pulse ?? null;
const nowOf = (presence: Seen) => presence.data?.now?.value ?? 0;
const lastSeenOf = (presence: Seen) => pulseOf(presence)?.lastSeen ?? null;
const waitOf = (presence: Seen) => pulseOf(presence)?.waitDays ?? null;
const reachableOf = (presence: Seen) =>
  presence.data?.seen?.value.reachable === true;
const openNowOf = (presence: Seen) => {
  const pulse = pulseOf(presence);
  return pulse !== null && isOpen(pulse, nowOf(presence));
};

const hereNow = (presence: Seen) =>
  lastSeenOf(presence) !== null && lastSeenOf(presence) === nowOf(presence);

export const stories = [
  story('chooses to open them after 7 days', {
    steps: [story.send({ _tag: 'WaitChosen', waitDays: 7 })],
    expect: (presence) => waitOf(presence) === 7 && !presence.model.changing,
    next: [
      story('eight days pass', {
        steps: [Story.control('time', 'TimePasses', { days: 8 })],
        expect: openNowOf,
      }),
    ],
  }),
  story('thirty days pass', {
    steps: [Story.control('time', 'TimePasses', { days: 30 })],
    expect: (presence) => openNowOf(presence) && !hereNow(presence),
  }),
  story('the vault goes down', {
    steps: [Story.control('vault', 'SetVault', { vault: 'unreachable' })],
    expect: (presence) =>
      !reachableOf(presence) && lastSeenOf(presence) !== null,
    next: [
      story('the vault comes back', {
        steps: [Story.control('vault', 'SetVault', { vault: 'answering' })],
        expect: reachableOf,
      }),
    ],
  }),
];
