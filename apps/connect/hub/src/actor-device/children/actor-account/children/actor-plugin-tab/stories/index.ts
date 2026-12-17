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
  Story.control('pages', 'SetCloudPages', { host: state });

const opens = Story.control('frames', 'PageOpens', { app: APP });

const draws = Story.control('frames', 'PageDraws', { app: APP });

const fails = Story.control('frames', 'PageFails', {
  app: APP,
  why: 'No Computer that runs todos is online.',
});

const is = (tag: Seen['_tag']) => (tab: Seen) => tab._tag === tag;

const heard = (tab: Seen) => tab._tag === 'Loading' && tab.state.heard;

export const stories = [
  story('Cloud is still giving its page', {
    expect: is('Building'),
    next: [
      story('Cloud gives its page, and its page says it is opening', {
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
      story('Cloud gives a page that never says it drew', {
        steps: [host('answering'), story.send({ _tag: 'Loaded' })],
        expect: is('Shown'),
      }),
      story('Cloud can’t give its page', {
        steps: [host('unreachable')],
        expect: is('NotInstalled'),
        next: [
          story('Cloud answers again, and tries again', {
            steps: [host('answering'), story.send({ _tag: 'Retried' })],
            expect: is('Loading'),
          }),
        ],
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

const reports = (status: 'Preparing' | 'Ready') =>
  Story.control('cloud', 'ReportStatus', {
    email: 'ada@kestack.test',
    computer: 'Ada-MacBook',
    plugin: APP,
    status,
    line: null,
  });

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
                Story.control('pages', 'CloudServes', {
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
          story(
            'its Computer was still preparing it, and it tries again by itself once it runs',
            {
              steps: [
                download('works'),
                reports('Preparing'),
                reports('Ready'),
              ],
              expect: keeps('1.0.0'),
            },
          ),
          story('the network comes back, and tries again', {
            steps: [download('works'), story.send({ _tag: 'Retried' })],
            expect: keeps('1.0.0'),
          }),
        ],
      }),
    ],
  }),
];
