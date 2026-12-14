import { Story } from '@kestack/kabuki/fake';

import { repoTreeStories } from '../children/shared/actor-tree/stories/index.js';
import { Project } from '../index.js';

const story = Story.for(Project);

export const monorepoStories = [
  story('reads the monorepo', {
    expect: (project) =>
      project._tag === 'Monorepo' &&
      project.state.workspace.packages.some(
        ({ path }) => path === 'apps/connect/contracts/cloud',
      ),
    next: [
      story.child('tree', repoTreeStories),
      story('hides the dev dependencies', {
        steps: [story.send({ _tag: 'ShownToggled', kind: 'dev' })],
        expect: (project) => project.props?.shown.dev === false,
        next: [story.child('tree', repoTreeStories)],
      }),
    ],
  }),
];
