import { Story } from '@kestack/kabuki/fake';

import { monorepoStories } from '../children/actor-project/stories/index.js';
import { Monoverse } from '../index.js';

const story = Story.for(Monoverse);

export const monoverseStories = [
  story('Opens Monoverse on the kestack monorepo', {
    expect: (monoverse) => monoverse._tag === 'Showing',
    next: [story.child('project', monorepoStories)],
  }),
];
