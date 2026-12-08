import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Account } from '../index.ts';

const story = Story.for(Account);

type Seen = Instance<typeof Account>;

const ADA = 'ada@kestack.test';

const connect = (name: string) =>
  Story.control('computers', 'ConnectComputer', { email: ADA, name });

const stop = (name: string) =>
  Story.control('computers', 'StopComputer', { email: ADA, name });

const cloud = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('computers', 'SetCloud', { cloud: state });

const onboarding = (account: Seen) => account._tag === 'Onboarding';

const unreachable = (account: Seen) => account._tag === 'Unreachable';

const listing =
  (...computers: ReadonlyArray<readonly [string, 'online' | 'offline']>) =>
  (account: Seen) =>
    account._tag === 'Connected' &&
    account.state.computers
      .map(({ name, online }) => `${name} ${online ? 'online' : 'offline'}`)
      .join() === computers.map(([name, seen]) => `${name} ${seen}`).join();

export const stories = [
  story('Connect Cloud answers', {
    steps: [cloud('answering')],
    expect: onboarding,
    next: [
      story('connects a Computer', {
        steps: [connect('Ada-MacBook')],
        expect: listing(['Ada-MacBook', 'online']),
        next: [
          story('connects another Computer', {
            steps: [connect('Ada-Mac-mini')],
            expect: listing(
              ['Ada-MacBook', 'online'],
              ['Ada-Mac-mini', 'online'],
            ),
          }),
          story('stops ke-connect on it', {
            steps: [stop('Ada-MacBook')],
            expect: listing(['Ada-MacBook', 'offline']),
          }),
        ],
      }),
      story('Connect Cloud slows down', {
        steps: [cloud('slow')],
        expect: onboarding,
        next: [
          story('connects a Computer', {
            steps: [connect('Ada-MacBook')],
            expect: onboarding,
            next: [
              story('Connect Cloud answers', {
                steps: [cloud('answering')],
                expect: listing(['Ada-MacBook', 'online']),
              }),
            ],
          }),
        ],
      }),
      story('Connect Cloud goes down', {
        steps: [cloud('unreachable')],
        expect: unreachable,
        next: [
          story('Connect Cloud comes back', {
            steps: [cloud('answering')],
            expect: onboarding,
          }),
        ],
      }),
    ],
  }),
];
