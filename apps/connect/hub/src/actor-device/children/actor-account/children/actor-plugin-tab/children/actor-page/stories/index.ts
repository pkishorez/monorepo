import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Page } from '../index.ts';

const story = Story.for(Page);

type Seen = Instance<typeof Page>;

const APP = 'todos';

const NEWER = '1.1.0';

const is = (tag: Seen['_tag']) => (page: Seen) => page._tag === tag;

const keeps = (version: string) => (page: Seen) =>
  page._tag === 'Installed' && page.state.kept.version === version;

const host = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('pages', 'SetPageHost', { host: state });

const download = (state: 'works' | 'slow' | 'fails') =>
  Story.control('pages', 'SetDownload', { download: state });

const checks = Story.control('frames', 'PageChecks', { app: APP });

const updates = Story.control('frames', 'PageUpdates', { app: APP });

const serves = Story.control('pages', 'DoorServes', {
  app: APP,
  version: NEWER,
});

export const missingStories = [
  story('no copy of its page is kept on this phone', {
    expect: is('Missing'),
  }),
];

export const stories = [
  story('its door serves a newer copy, and its page asks for one', {
    steps: [serves, checks],
    expect: (page) => page._tag === 'Newer' && page.state.newer === NEWER,
    next: [
      story('its page asks to take it', {
        steps: [updates],
        expect: keeps(NEWER),
      }),
      story('the download is slow, and its page asks to take it', {
        steps: [download('slow'), updates],
        expect: is('Updating'),
        next: [
          story('the download fails', {
            steps: [download('fails')],
            expect: (page) =>
              page._tag === 'Failed' && page.state.kept.version === '1.0.0',
            next: [
              story('the network comes back, and its page asks again', {
                steps: [download('works'), updates],
                expect: keeps(NEWER),
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  story('its door is slow, and its page asks for a newer copy', {
    steps: [host('slow'), checks],
    expect: is('Checking'),
    next: [
      story('its door answers with the copy it keeps', {
        steps: [host('answering')],
        expect: keeps('1.0.0'),
      }),
    ],
  }),
  story('its door can’t be reached, and its page asks for a newer copy', {
    steps: [host('unreachable'), checks],
    expect: is('Failed'),
  }),
];
