import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { PluginTab } from '../index.ts';

const story = Story.for(PluginTab);

type Seen = Instance<typeof PluginTab>;

const host = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('pages', 'SetPageHost', { host: state });

const is = (tag: Seen['_tag']) => (tab: Seen) => tab._tag === tag;

export const stories = [
  story('its address is still being found', {
    expect: is('Finding'),
    next: [
      story('the app’s door answers', {
        steps: [host('answering')],
        expect: is('Loading'),
        next: [
          story('its frame finishes loading', {
            steps: [story.send({ _tag: 'Loaded' })],
            expect: is('Shown'),
          }),
        ],
      }),
      story('there is no door for apps', {
        steps: [host('unreachable')],
        expect: is('Unreachable'),
      }),
    ],
  }),
];
