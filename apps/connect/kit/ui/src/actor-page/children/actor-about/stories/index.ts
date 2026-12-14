import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { About } from '../index.js';
import { versionRowOf } from '../logic/shared/index.js';

type Seen = Parameters<typeof versionRowOf>[0];

const story = Story.for(About);

const switches = story.send({ _tag: 'BuiltSwitched' });

const rowOf = (about: Instance<typeof About>) =>
  about.props === undefined ? null : versionRowOf(about as unknown as Seen);

const countsBack = (about: Instance<typeof About>) =>
  rowOf(about)?.built?.text.endsWith(' ago') === true;

export const releasedStories = [
  story('reads its release', {
    expect: (about) => {
      const row = rowOf(about);
      return (
        row !== null &&
        row.release !== null &&
        row.note !== null &&
        row.caption === 'Up to date' &&
        countsBack(about)
      );
    },
    next: [
      story('taps when it was built', {
        steps: [switches],
        expect: (about) =>
          rowOf(about)?.built?.label.endsWith('Show how long ago') === true,
        next: [
          story('taps it again', {
            steps: [switches],
            expect: countsBack,
          }),
        ],
      }),
    ],
  }),
];

export const updatingStories = [
  story('reads that an update is on its way', {
    expect: (about) => {
      const row = rowOf(about);
      return (
        row !== null &&
        row.release !== null &&
        row.caption?.startsWith('Updating to ') === true &&
        row.note === null &&
        row.built === null
      );
    },
  }),
];
