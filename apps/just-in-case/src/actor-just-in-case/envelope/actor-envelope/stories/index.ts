import { Story } from '@kestack/kabuki/fake';
import { DAY } from '../../../../server/rpc/contract/index.ts';
import { Envelope } from '../index.ts';

const story = Story.for(Envelope);

const passes = (days: number) => Story.control('time', 'TimePasses', { days });

const vault = (mode: 'answering' | 'unreachable') =>
  Story.control('vault', 'SetVault', { vault: mode });

export const stories = [
  story('a year passes', {
    steps: [passes(366)],
    expect: (envelope) =>
      envelope._tag === 'Open' &&
      envelope.state.to === 'Mom' &&
      envelope.state.from === 'Ada',
  }),
  story('a month passes', {
    steps: [passes(30)],
    expect: (envelope) => envelope._tag === 'Sealed',
    next: [
      story('Ada moves it ten years out on her phone', {
        steps: [
          Story.control('vault', 'Wrote', {
            email: 'ada@kestack.test',
            name: 'Ada',
            to: 'Mom',
            body: 'Mom, still here. Still thinking of you.',
            opensInDays: 3650,
            public: false,
            recipients: [],
          }),
        ],
        next: [
          story('a year passes', {
            steps: [passes(366)],
            expect: (envelope) =>
              envelope._tag === 'Sealed' &&
              envelope.state.opensAt > Date.UTC(2036, 0, 1) &&
              envelope.state.opensAt < Date.UTC(2037, 0, 1) + 30 * DAY,
          }),
        ],
      }),
    ],
  }),
  story('the vault goes down', {
    steps: [vault('unreachable')],
    expect: (envelope) => envelope._tag === 'Sealed',
    next: [
      story('a year passes', {
        steps: [passes(366)],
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
