import { Story } from '@kestack/kabuki/fake';
import { DAY } from '../../../../server/rpc/contract/index.ts';
import { Envelope } from '../index.ts';

const story = Story.for(Envelope);

const passes = (days: number) => Story.control('time', 'TimePasses', { days });

const vault = (mode: 'answering' | 'unreachable') =>
  Story.control('vault', 'SetVault', { vault: mode });

export const stories = [
  story('thirty days pass', {
    steps: [passes(30)],
    expect: (envelope) =>
      envelope._tag === 'Open' &&
      envelope.state.to === 'Mom' &&
      envelope.state.from === 'Ada',
  }),
  story('twenty days pass', {
    steps: [passes(20)],
    expect: (envelope) => envelope._tag === 'Sealed',
    next: [
      story('Ada writes to Mom again on her phone', {
        steps: [
          Story.control('vault', 'Wrote', {
            email: 'ada@kestack.test',
            name: 'Ada',
            to: 'Mom',
            body: 'Mom, still here. Still thinking of you.',
          }),
        ],
        next: [
          story('ten more days pass', {
            steps: [passes(10)],
            expect: (envelope) =>
              envelope._tag === 'Sealed' &&
              envelope.state.opensAt - envelope.state.lastSeen === 30 * DAY &&
              envelope.state.lastSeen >
                (envelope.data?.now?.value ?? 0) - 11 * DAY,
          }),
        ],
      }),
    ],
  }),
  story('the vault goes down', {
    steps: [vault('unreachable')],
    expect: (envelope) => envelope._tag === 'Sealed',
    next: [
      story('thirty days pass', {
        steps: [passes(30)],
        expect: (envelope) => envelope._tag === 'Unreachable',
        next: [
          story('the vault comes back', {
            steps: [vault('answering')],
            expect: (envelope) => envelope._tag === 'Unreachable',
            next: [
              story('tries again', {
                steps: [story.send({ _tag: 'RetryChosen' })],
                expect: (envelope) => envelope._tag === 'Open',
              }),
            ],
          }),
        ],
      }),
    ],
  }),
];
