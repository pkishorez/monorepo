import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { HubUpdate } from '../index.ts';

const story = Story.for(HubUpdate);

type Seen = Instance<typeof HubUpdate>;

const is = (tag: Seen['_tag']) => (hub: Seen) => hub._tag === tag;

const install = (how: 'works' | 'slow' | 'fails') =>
  Story.control('versions', 'SetHubInstall', { install: how });

const restart = story.send({ _tag: 'RestartChosen' });

const failedBecause = (words: string) => (hub: Seen) =>
  hub._tag === 'Failed' && hub.state.why.includes(words);

export const browserStories = [
  story('leaves updates to the browser', { expect: is('Unsupported') }),
];

export const phoneStories = [
  story('runs the newest Hub', { expect: is('Current') }),
];

export const newerStories = [
  story('downloads the newer Hub', {
    expect: is('Installing'),
    next: [
      story('the download ends', {
        steps: [install('works')],
        expect: is('Ready'),
        next: [
          story('restarts into it', {
            steps: [restart],
            expect: is('Updating'),
            next: [
              story('the newer Hub does not start', {
                expect: (hub) =>
                  hub._tag === 'Failed' && hub.state.step === 'restart',
              }),
            ],
          }),
          story('the app goes to the background, and moves into it', {
            steps: [Story.control('versions', 'PutAppAway', {})],
            expect: is('Updating'),
            next: [
              story('the newer Hub does not take over', {
                expect: failedBecause('did not take over'),
              }),
            ],
          }),
        ],
      }),
      story('the download takes too long', {
        expect: failedBecause('in time'),
      }),
      story('the download fails', {
        steps: [install('fails')],
        expect: failedBecause('offline'),
      }),
    ],
  }),
];
