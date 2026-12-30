import type { InspectorTab } from '@kestack/devtools-kabuki/devtools';
import { SessionInspectorView } from '../actor-app/children/shared/actor-session-inspector/index.js';
import { ProjectView } from './actor-project/index.js';
import { WorktreeView } from './actor-project/children/actor-worktree/index.js';
import { TestsView } from './actor-project/children/actor-worktree/children/actor-tests/index.js';
import { ScenarioView } from './actor-project/children/actor-worktree/children/actor-tests/children/actor-scenario/index.js';
import { AppInstanceView } from './actor-project/children/actor-worktree/children/actor-app-instance/index.js';
import { BrowserInspectorView } from './actor-project/children/actor-worktree/children/actor-app-browser/children/actor-browser-inspector/index.js';
import { AppBrowserView } from './actor-project/children/actor-worktree/children/actor-app-browser/index.js';

interface Asked {
  readonly tab?: InspectorTab;
}

const opened = ({ tab }: Asked) => (tab === undefined ? {} : { opensOn: tab });

interface ProjectParams {
  readonly project: string;
}

interface WorktreeParams extends ProjectParams {
  readonly worktree: string;
}

interface TestsParams extends WorktreeParams {
  readonly group: string;
}

interface ScenarioParams extends TestsParams {
  readonly scenario: string;
}

interface InstanceParams extends WorktreeParams {
  readonly instance: string;
}

interface SessionParams extends InstanceParams {
  readonly session: string;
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
        Tests: {
          view: TestsView,
          props: ({ params }: { readonly params: TestsParams }) => ({
            project: params.project,
            worktree: params.worktree,
            group: params.group,
          }),
          routes: {
            Scenario: {
              view: ScenarioView,
              props: ({ params }: { readonly params: ScenarioParams }) => ({
                project: params.project,
                worktree: params.worktree,
                group: params.group,
                scenario: params.scenario,
              }),
            },
          },
        },
        Instance: {
          view: AppInstanceView,
          props: ({ params }: { readonly params: InstanceParams }) => ({
            project: params.project,
            worktree: params.worktree,
            instance: params.instance,
          }),
          routes: {
            Kabuki: {
              view: SessionInspectorView,
              props: ({
                params,
                query,
              }: {
                readonly params: SessionParams;
                readonly query: Asked;
              }) => ({
                name: params.session,
                ...opened(query),
              }),
            },
          },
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
              props: ({
                params,
                query,
              }: {
                readonly params: BrowserParams;
                readonly query: Asked;
              }) => ({
                ...opened(query),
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
