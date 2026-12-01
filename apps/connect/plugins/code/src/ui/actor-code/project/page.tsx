import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { keyOf } from '@kestack/connect/plugin/ui';
import { ProjectPage } from '../logic/shared/index.ts';
import { Project, ProjectView } from './actor-project/index.ts';

export const ProjectPageLive = ProjectPage.build({
  children: {
    project: Actor.child(Project, {
      input: ({ props }) => ({
        key: keyOf(props.params),
        project: props.params.project,
      }),
    }),
  },
});

export const ProjectPageView = View.make(ProjectPageLive, ({ children }) => (
  <ProjectView instance={children.project} />
));
