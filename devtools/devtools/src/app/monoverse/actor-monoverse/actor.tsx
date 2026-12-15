import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';

import { ReadProjects } from '../replica/index.js';
import {
  Project,
  ProjectView,
  isOutermost,
} from './children/actor-project/index.js';
import {
  ProjectList,
  ProjectListView,
} from './children/actor-project-list/index.js';
import {
  MonoverseShape,
  init,
  isShowing,
  listProps,
  projectInput,
  projectKey,
  projectProps,
  updates,
  workers,
} from './logic/index.js';
import { Body } from './view/index.js';

export const Monoverse = MonoverseShape.build({
  init,
  on: updates,
  workers,
  data: { projects: ReadProjects.read(() => ({})) },
  children: {
    list: Actor.child(ProjectList, {
      props: listProps,
      emits: {
        Picked: ({ project }) => ({ _tag: 'Picked', project }),
        Changed: () => ({ _tag: 'ListAsked' }),
      },
    }),
    project: Actor.child(Project, {
      while: isShowing,
      key: projectKey,
      input: projectInput,
      props: projectProps,
      emits: {
        Moved: ({ _tag, ...where }) => ({ _tag: 'Moved', ...where }),
        Left: () => ({ _tag: 'ProjectLeft' }),
      },
    }),
  },
});

export const MonoverseView = View.make(Monoverse, (self) => (
  <Body
    {...self}
    outermost={useChild(self.children.project, isOutermost) ?? true}
    list={<ProjectListView instance={self.children.list} />}
    project={
      self.children.project === undefined ? null : (
        <ProjectView instance={self.children.project} />
      )
    }
  />
));
