import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Trail,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { ToastNotice } from '@kestack/web-platform/ui/components/toast';
import { SidebarButton } from '../../../actor-app/view/shared/index.js';
import { routes } from '../../../routes.js';
import { rowsIn } from '../../replica/index.js';
import { worktreesByState } from '../shared/index.js';
import type { ListedWorktree } from '../shared/index.js';
import type { ProjectShape } from '../shape.js';
import { ProjectMenu } from './project-menu.js';

function Worktrees({
  title,
  project,
  shown,
  worktrees,
}: {
  readonly title: string;
  readonly project: string;
  readonly shown: string | null;
  readonly worktrees: ReadonlyArray<ListedWorktree>;
}) {
  if (worktrees.length === 0) return null;
  return (
    <ListSection title={title}>
      <List navigable>
        {worktrees.map(({ id, name, summary, apps }) => (
          <ListItem key={id} divider="dot">
            <Router.Link
              {...ROW_DATA}
              to={routes.Workbench.Worktree({ project, worktree: id })}
              aria-current={id === shown ? 'page' : undefined}
              aria-label={`${name}, ${summary.text}`}
              className={rowClass({ lines: apps === '' ? 1 : 2 })}
            >
              <ListDot tone={summary.tone} />
              <ListText>
                <ListTitle>
                  <span
                    className={
                      apps === '' ? 'text-muted-foreground' : undefined
                    }
                  >
                    {name}
                  </span>
                </ListTitle>
                {apps !== '' && (
                  <ListCaption>
                    {summary.text} · {apps}
                  </ListCaption>
                )}
              </ListText>
              <ListChevron />
            </Router.Link>
          </ListItem>
        ))}
      </List>
    </ListSection>
  );
}

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-5 px-4 py-6">
      {[0, 1, 2].map((key) => (
        <Skeleton key={key} className="h-5 w-40" />
      ))}
    </div>
  );
}

export function Body({
  root,
  props,
  model,
  data,
  send,
}: ViewPropsOf<typeof ProjectShape>) {
  const { route } = Router.useRouter<typeof routes>();
  const project = rowsIn(data.projects.value).find(
    ({ id }) => id === props.project,
  );
  const worktrees =
    project === undefined
      ? null
      : worktreesByState(project, rowsIn(data.instances.value));
  const shown =
    route?._tag === 'Workbench' ? (route.child?.params.worktree ?? null) : null;
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail align="center">
        <TrailScreen name={props.project}>
          <Page
            header={
              <Header>
                <SidebarButton />
                <HeaderTitle subtitle="Worktrees">{props.project}</HeaderTitle>
                {project !== undefined && (
                  <ProjectMenu
                    name={props.project}
                    onRemove={() => send({ _tag: 'Removed' })}
                  />
                )}
              </Header>
            }
          >
            {data.projects.value._tag === 'Pending' ? (
              <Loading />
            ) : data.projects.value._tag === 'Failure' &&
              data.projects.value.value === null ? (
              <p
                role="alert"
                className="px-4 py-6 text-control text-muted-foreground"
              >
                {data.projects.value.error.message}
              </p>
            ) : worktrees === null ? (
              <p className="px-4 py-6 text-control text-muted-foreground">
                {props.project} is not on the Workbench. Add it from the
                sidebar.
              </p>
            ) : (
              <>
                {project?.problem != null && (
                  <p
                    role="alert"
                    className="px-4 py-6 text-control text-pretty text-muted-foreground"
                  >
                    {project.problem} Put its folder back, or remove the
                    project.
                  </p>
                )}
                <Worktrees
                  title="Running"
                  project={props.project}
                  shown={shown}
                  worktrees={worktrees.running}
                />
                <Worktrees
                  title="Not running"
                  project={props.project}
                  shown={shown}
                  worktrees={worktrees.notRunning}
                />
                <Worktrees
                  title="No workbench.ts"
                  project={props.project}
                  shown={shown}
                  worktrees={worktrees.withoutWorkbench}
                />
              </>
            )}
          </Page>
        </TrailScreen>
        <TrailNext onOpenChange={() => send({ _tag: 'WorktreeClosed' })}>
          {shown !== null && <Router.Outlet />}
        </TrailNext>
      </Trail>
      <ToastNotice
        type="error"
        title={model.refused}
        onGone={() => send({ _tag: 'RefusalSeen' })}
      />
    </div>
  );
}
