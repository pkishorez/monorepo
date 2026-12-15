import { Story } from '@kestack/kabuki/fake';

import {
  emptyListStories,
  failingListStories,
  listStories,
} from '../children/actor-project-list/stories/index.js';
import {
  failingStories,
  missingStories,
  monorepoStories,
  neverTakenStories,
  singleStories,
  slowStories,
  unchangedStories,
} from '../children/actor-project/stories/index.js';
import { answeredIn } from '../../replica/index.js';
import { Monoverse } from '../index.js';

const story = Story.for(Monoverse);

const opensProject = (id: string) => ({
  steps: [story.send('list', { _tag: 'Picked', id })],
  expect: (monoverse: {
    readonly model: { readonly place: { readonly project: string | null } };
  }) => monoverse.model.place.project === id,
});

const answer = (
  of: 'projects' | 'project' | 'package' | 'changes' | 'file' | 'shots',
  to: 'answers' | 'slow' | 'fails',
) => Story.control('projects', 'SetAnswer', { of, to });

export const monoverseStories = [
  story('Opens Monoverse', {
    expect: ({ data }) => answeredIn(data?.projects) !== null,
    next: [
      story.child('list', listStories),
      story('opens a monorepo', {
        ...opensProject('kestack'),
        next: [story.child('project', monorepoStories)],
      }),
      story('opens a project whose folder is gone', {
        ...opensProject('old-site'),
        next: [story.child('project', missingStories)],
      }),
    ],
  }),
  story('Opens Monoverse for the first time', {
    steps: [Story.control('projects', 'ForgetProjects', {})],
    expect: ({ data }) => answeredIn(data?.projects) !== null,
    next: [story.child('list', emptyListStories)],
  }),
  story('Opens Monoverse on a slow computer', {
    steps: [
      answer('projects', 'slow'),
      answer('project', 'slow'),
      answer('package', 'slow'),
      answer('changes', 'slow'),
      answer('file', 'slow'),
      answer('shots', 'slow'),
    ],
    expect: ({ data }) => answeredIn(data?.projects) === null,
    next: [
      story('its projects come in', {
        steps: [answer('projects', 'answers')],
        expect: ({ data }) => answeredIn(data?.projects) !== null,
        next: [
          story('opens a monorepo', {
            ...opensProject('kestack'),
            next: [story.child('project', slowStories)],
          }),
        ],
      }),
    ],
  }),
  story('Opens Monoverse when nothing can be read', {
    steps: [
      answer('projects', 'fails'),
      answer('project', 'fails'),
      answer('package', 'fails'),
      answer('changes', 'fails'),
      answer('file', 'fails'),
      answer('shots', 'fails'),
    ],
    expect: ({ data }) => data?.projects?.value._tag === 'Failure',
    next: [
      story.child('list', failingListStories),
      story('tries again, and its projects come in', {
        steps: [
          answer('projects', 'answers'),
          story.send({ _tag: 'ListAsked' }),
        ],
        expect: ({ data }) => answeredIn(data?.projects) !== null,
        next: [
          story('opens a monorepo', {
            ...opensProject('kestack'),
            next: [story.child('project', failingStories)],
          }),
        ],
      }),
    ],
  }),
  story('Opens Monoverse with nothing in git', {
    steps: [Story.control('projects', 'SetGit', { git: 'none' })],
    expect: ({ data }) => answeredIn(data?.projects) !== null,
    next: [
      story('opens a single Package', {
        ...opensProject('pocket-notes'),
        next: [story.child('project', singleStories)],
      }),
    ],
  }),
  story('Opens Monoverse with everything committed', {
    steps: [Story.control('projects', 'SetGit', { git: 'committed' })],
    expect: ({ data }) => answeredIn(data?.projects) !== null,
    next: [
      story('opens a monorepo', {
        ...opensProject('kestack'),
        next: [story.child('project', unchangedStories)],
      }),
    ],
  }),
  story('Opens Monoverse before any pictures were taken', {
    steps: [
      Story.control('projects', 'SetShots', { shots: 'none' }),
      Story.control('projects', 'SetPace', { pace: 'half' }),
    ],
    expect: ({ data }) => answeredIn(data?.projects) !== null,
    next: [
      story('opens a monorepo', {
        ...opensProject('kestack'),
        next: [story.child('project', neverTakenStories)],
      }),
    ],
  }),
];
