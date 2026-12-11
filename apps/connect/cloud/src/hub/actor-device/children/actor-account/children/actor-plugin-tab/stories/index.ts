import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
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
