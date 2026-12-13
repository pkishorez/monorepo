import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import {
  missingStories as missingPage,
  stories as pageStories,
} from '../children/actor-page/stories/index.ts';
import { PluginTab } from '../index.ts';

const story = Story.for(PluginTab);

type Seen = Instance<typeof PluginTab>;

const APP = 'todos';

const host = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('pages', 'SetPageHost', { host: state });

const opens = Story.control('frames', 'PageOpens', { app: APP });

const draws = Story.control('frames', 'PageDraws', { app: APP });

const fails = Story.control('frames', 'PageFails', {
  app: APP,
  why: 'No Computer that runs todos is online.',
});

const is = (tag: Seen['_tag']) => (tab: Seen) => tab._tag === tag;

const heard = (tab: Seen) => tab._tag === 'Loading' && tab.state.heard;

export const stories = [
  story('its address is still being found', {
    expect: is('Finding'),
    next: [
      story('the app’s door answers, and its page says it is opening', {
        steps: [host('answering'), opens],
        expect: heard,
        next: [
          story('its page draws', {
            steps: [draws],
            expect: is('Shown'),
            next: [
              story('its page reloads into a new Version', {
                steps: [opens],
                expect: heard,
              }),
            ],
          }),
          story('its page can’t start', {
            steps: [fails],
            expect: is('Failed'),
            next: [
              story('tries again', {
                steps: [story.send({ _tag: 'Retried' }), opens],
                expect: heard,
              }),
            ],
          }),
        ],
      }),
      story('the app’s door answers with an older page, which says nothing', {
        steps: [host('answering'), story.send({ _tag: 'Loaded' })],
        expect: is('Shown'),
      }),
      story('there is no door for apps', {
        steps: [host('unreachable')],
        expect: is('Unreachable'),
      }),
    ],
  }),
];

const misses = (missing: string | null) =>
  Story.control('cloud', 'SetMissing', {
    email: 'ada@kestack.test',
    computer: 'Ada-MacBook',
    plugin: APP,
    missing,
  });

const connectIs = (connect: 'current' | 'old') =>
  Story.control('cloud', 'SetConnect', { connect });

const reload = story.send({ _tag: 'ReloadChosen' });

const broken = (tab: Seen) =>
  tab.props?.standing === 'failed' && !tab.model.reloading;

export const brokenStories = [
  story('reloads it before anything is fixed', {
    steps: [reload],
    expect: broken,
  }),
  story('installs what is missing, then reloads it', {
    steps: [misses(null), reload],
    expect: (tab) => tab.props?.standing === 'running',
  }),
  story('reloads it while Connect there is too old to', {
    steps: [connectIs('old'), reload],
    expect: (tab) => broken(tab) && tab.model.refused !== null,
    next: [
      story('it stops there, and the refusal goes', {
        steps: [
          Story.control('cloud', 'ReportStatus', {
            email: 'ada@kestack.test',
            computer: 'Ada-MacBook',
            plugin: APP,
            status: 'Stopped',
            line: null,
          }),
        ],
        expect: (tab) => tab.model.refused === null,
      }),
      story('updates Connect there, and reloads it', {
        steps: [connectIs('current'), misses(null), reload],
        expect: (tab) =>
          tab.props?.standing === 'running' && tab.model.refused === null,
      }),
    ],
  }),
];

const download = (state: 'works' | 'slow' | 'fails') =>
  Story.control('pages', 'SetDownload', { download: state });

const NEWER = '1.1.0';

const keeps = (version: string) => (tab: Seen) =>
  tab._tag === 'Loading' &&
  decodeURIComponent(tab.state.url).includes(`Version ${version}`);

export const phoneStories = [
  story('its page is still downloading', {
    expect: is('Installing'),
    next: [
      story('the download ends, and its page draws', {
        steps: [download('works'), draws],
        expect: is('Shown'),
        next: [
          story.child('page', pageStories),
          story(
            'its Computer takes a new Version, and the phone downloads it',
            {
              steps: [
                Story.control('pages', 'DoorServes', {
                  app: APP,
                  version: NEWER,
                }),
                Story.control('cloud', 'TakeVersion', {
                  email: 'ada@kestack.test',
                  computer: 'Ada-MacBook',
                  plugin: APP,
                  version: NEWER,
                }),
              ],
              expect: keeps(NEWER),
            },
          ),
        ],
      }),
      story('the download fails', {
        steps: [download('fails')],
        expect: is('NotInstalled'),
        next: [
          story.child('page', missingPage),
          story('the network comes back, and tries again', {
            steps: [download('works'), story.send({ _tag: 'Retried' })],
            expect: keeps('1.0.0'),
          }),
        ],
      }),
    ],
  }),
];
