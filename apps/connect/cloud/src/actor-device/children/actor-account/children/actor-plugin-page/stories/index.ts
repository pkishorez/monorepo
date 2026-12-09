import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { PluginPage } from '../index.ts';

const story = Story.for(PluginPage);

type Seen = Instance<typeof PluginPage>;

const host = (state: 'answering' | 'slow' | 'unreachable') =>
  Story.control('pages', 'SetPageHost', { host: state });

const is = (tag: Seen['_tag']) => (page: Seen) => page._tag === tag;

export const stories = [
  story('its address is still being found', {
    expect: is('Finding'),
    next: [
      story('the page host answers', {
        steps: [host('answering')],
        expect: is('Loading'),
        next: [
          story('its frame finishes loading', {
            steps: [story.send({ _tag: 'Loaded' })],
            expect: is('Shown'),
          }),
        ],
      }),
      story('there is no page host', {
        steps: [host('unreachable')],
        expect: is('Unreachable'),
      }),
    ],
  }),
];
