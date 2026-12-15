import { Story } from '@kestack/kabuki/fake';

import { FolderPicker } from '../index.js';

const story = Story.for(FolderPicker);

export const folderStories = [
  story('sees the home folder', {
    expect: ({ model }) => model.listing !== null,
    next: [
      story('goes into the code folder', {
        steps: [story.send({ _tag: 'Entered', name: 'code' })],
        expect: ({ model }) =>
          model.listing?.folders.some(({ name }) => name === 'shop-front') ===
          true,
        next: [
          story('goes into a folder that is no project, and opens it', {
            steps: [
              story.send({ _tag: 'Entered', name: 'sketches' }),
              story.send({ _tag: 'Chose' }),
            ],
            expect: ({ model }) => model.problem !== null,
          }),
        ],
      }),
      story('searches for a folder', {
        steps: [story.send({ _tag: 'Typed', query: 'do' })],
        expect: ({ model }) => model.query === 'do',
        next: [
          story('searches for one that is not there', {
            steps: [story.send({ _tag: 'Typed', query: 'garden' })],
            expect: ({ model }) => model.query === 'garden',
          }),
        ],
      }),
    ],
  }),
];
