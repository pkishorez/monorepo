import { Story } from '@kestack/kabuki/fake';

import { folderStories } from '../children/actor-folder-picker/stories/index.js';
import { ProjectList } from '../index.js';

const story = Story.for(ProjectList);

const looksForAFolder = story('looks for a folder to open', {
  steps: [story.send({ _tag: 'FolderAsked' })],
  expect: ({ model }) => model.adding,
  next: [story.child('folders', folderStories)],
});

export const listStories = [
  looksForAFolder,
  story('removes a project', {
    steps: [story.send({ _tag: 'Removed', id: 'old-site' })],
    expect: ({ model }) => model.removed.length === 1,
    next: [
      story('wants it back', {
        steps: [story.send({ _tag: 'Undone', id: 'old-site' })],
        expect: ({ props }) =>
          props?.projects?.some(({ id }) => id === 'old-site') === true,
      }),
    ],
  }),
];

export const emptyListStories = [looksForAFolder];

export const failingListStories = [
  story('tries again', {
    steps: [
      Story.control('projects', 'SetAnswer', { of: 'projects', to: 'answers' }),
      story.send({ _tag: 'Retried' }),
    ],
    expect: ({ props }) => props?.projects != null,
  }),
];
