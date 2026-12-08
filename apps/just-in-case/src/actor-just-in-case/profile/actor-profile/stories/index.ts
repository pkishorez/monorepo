import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Profile } from '../index.ts';

const story = Story.for(Profile);

type Seen = Instance<typeof Profile>;

const passes = (days: number) => Story.control('time', 'TimePasses', { days });

const vault = (mode: 'answering' | 'unreachable') =>
  Story.control('vault', 'SetVault', { vault: mode });

const allOpen = (profile: Seen) =>
  profile._tag === 'Shown' &&
  profile.state.profile.letters.length === 2 &&
  profile.state.profile.letters.every(({ _tag }) => _tag === 'Opened');

const sealedStill = (profile: Seen) =>
  profile._tag === 'Shown' &&
  profile.state.profile.letters.some(({ _tag }) => _tag === 'Sealed');

export const stories = [
  story('ten years pass', {
    steps: [passes(3660)],
    expect: allOpen,
  }),
  story('the vault goes down', {
    steps: [vault('unreachable')],
    expect: (profile) => profile._tag === 'Shown',
    next: [
      story('ten years pass', {
        steps: [passes(3660)],
        expect: sealedStill,
        next: [
          story('the vault comes back', {
            steps: [vault('answering')],
            expect: allOpen,
          }),
        ],
      }),
    ],
  }),
];

export const unreachable = [
  story('the vault comes back', {
    steps: [vault('answering')],
    expect: (profile) => profile._tag === 'Unreachable',
    next: [
      story('tries again', {
        steps: [story.send({ _tag: 'RetryChosen' })],
        expect: (profile) => profile._tag === 'Shown',
      }),
    ],
  }),
];
