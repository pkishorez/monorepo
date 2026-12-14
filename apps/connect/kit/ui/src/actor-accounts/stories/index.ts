import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Accounts } from '../index.js';

type Seen = Instance<typeof Accounts>;

const story = Story.for(Accounts);

const control = (name: string, args: Record<string, unknown> = {}) =>
  Story.control('opening', name, args);

const signsInAs = (account: string) => control('SignsInAs', { account });

const opensOn = (account: string) => (accounts: Seen) =>
  accounts.state._tag === 'Open' && accounts.state.account === account;

const fake = (world: unknown) =>
  (world as { readonly opening: { readonly reloaded: boolean } }).opening;

const clears = story.send({ _tag: 'ClearAsked' });

export const accountsStories = [
  story('Opens an app while the Hub is slow', {
    steps: [control('HubSlowsDown')],
    expect: (accounts) => accounts.state._tag === 'Opening',
    next: [
      story('the Hub answers, and no account is known yet', {
        steps: [control('HubAnswers')],
        expect: (accounts) => accounts.state._tag === 'Waiting',
        next: [
          story('signs in as Ada', {
            steps: [signsInAs('ada')],
            expect: opensOn('ada'),
          }),
        ],
      }),
      story('signs in as Ada before the Hub answers', {
        steps: [signsInAs('ada'), control('HubAnswers')],
        expect: opensOn('ada'),
      }),
    ],
  }),
  story('Opens an app on a device that opened Ada before', {
    steps: [control('DeviceRemembersAccount', { account: 'ada' })],
    expect: opensOn('ada'),
    next: [
      story('signs in as Bob instead', {
        steps: [signsInAs('bob')],
        expect: opensOn('bob'),
      }),
      story('clears the app', {
        steps: [clears],
        expect: (accounts, world) =>
          accounts.state._tag === 'Clearing' && fake(world).reloaded,
      }),
      story('clears the app, and the browser refuses', {
        steps: [
          control('ClearingFails', { why: 'The storage is locked' }),
          clears,
        ],
        expect: (accounts) =>
          accounts.state._tag === 'ClearFailed' &&
          accounts.state.why === 'The storage is locked',
      }),
    ],
  }),
  story('Opens an app from the Hub signed in as Ada', {
    steps: [control('HubKnowsAccount', { account: 'ada' })],
    expect: opensOn('ada'),
  }),
  story('Opens an app offline, on a device that never opened it', {
    steps: [control('PhoneGoesOffline')],
    expect: (accounts) =>
      accounts.state._tag === 'Waiting' &&
      accounts.model.reach._tag === 'Offline',
  }),
];
