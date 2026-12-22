import { ProjectView } from './actor-project/index.js';
import { WorktreeView } from './actor-project/children/actor-worktree/index.js';
import { AppInstanceView } from './actor-project/children/actor-worktree/children/actor-app-instance/index.js';

interface ProjectParams {
  readonly project: string;
}

interface WorktreeParams extends ProjectParams {
  readonly worktree: string;
}

interface InstanceParams extends WorktreeParams {
  readonly instance: string;
}

export const workbenchPage = {
  view: ProjectView,
  props: ({ params }: { readonly params: ProjectParams }) => ({
    project: params.project,
  }),
  routes: {
    Worktree: {
      view: WorktreeView,
      props: ({ params }: { readonly params: WorktreeParams }) => ({
        project: params.project,
        worktree: params.worktree,
      }),
      routes: {
        Instance: {
          view: AppInstanceView,
          props: ({ params }: { readonly params: InstanceParams }) => ({
            project: params.project,
            worktree: params.worktree,
            instance: params.instance,
          }),
        },
      },
    },
  },
};
