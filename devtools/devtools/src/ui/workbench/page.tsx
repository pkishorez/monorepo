import { ProjectView } from './actor-project/index.js';
import { WorktreeView } from './actor-project/children/actor-worktree/index.js';
import { AppInstanceView } from './actor-project/children/actor-worktree/children/actor-app-instance/index.js';
import { BrowserInspectorView } from './actor-project/children/actor-worktree/children/actor-app-browser/children/actor-browser-inspector/index.js';
import { AppBrowserView } from './actor-project/children/actor-worktree/children/actor-app-browser/index.js';

interface ProjectParams {
  readonly project: string;
}

interface WorktreeParams extends ProjectParams {
  readonly worktree: string;
}

interface InstanceParams extends WorktreeParams {
  readonly instance: string;
}

interface BrowserParams extends InstanceParams {
  readonly browser: string;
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
        Browser: {
          view: AppBrowserView,
          props: ({ params }: { readonly params: BrowserParams }) => ({
            project: params.project,
            worktree: params.worktree,
            instance: params.instance,
            browser: params.browser,
          }),
          routes: {
            Kabuki: {
              view: BrowserInspectorView,
              props: ({ params }: { readonly params: BrowserParams }) => ({
                project: params.project,
                worktree: params.worktree,
                instance: params.instance,
                browser: params.browser,
              }),
            },
          },
        },
      },
    },
  },
};
