import { GitPullRequestIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Router } from '@kestack/kabuki/react/routing';
import {
  List,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type {
  ProjectPullRequests,
  PullRequest,
  PullRequestFilter,
} from '../../../../server/rpc/contract/index.js';
import { reviewOf } from '../../../routes.js';
import {
  FILTERS,
  captionOfPullRequest,
  changedSinceOf,
  linesOf,
} from '../../shared/index.js';

export function FilterChoice({
  value,
  onChange,
}: {
  readonly value: PullRequestFilter;
  readonly onChange: (filter: PullRequestFilter) => void;
}) {
  return (
    <SegmentedControl<PullRequestFilter>
      size="sm"
      aria-label="Which pull requests"
      value={value}
      onValueChange={(next: PullRequestFilter | null) => {
        if (next !== null) onChange(next);
      }}
    >
      {FILTERS.map(({ value: one, label }) => (
        <SegmentedControlItem key={one} value={one} className="flex-auto">
          {label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

export function Lines({
  added,
  removed,
}: {
  readonly added: number;
  readonly removed: number;
}) {
  return (
    <span className="flex shrink-0 font-mono text-caption tabular-nums">
      <span className="w-[6ch] text-right text-(--code-tag)">
        +{linesOf(added)}
      </span>
      <span className="w-[6ch] text-right text-destructive">
        {removed > 0 && `−${linesOf(removed)}`}
      </span>
    </span>
  );
}

function Row({
  project,
  pullRequest,
  now,
}: {
  readonly project: string;
  readonly pullRequest: PullRequest;
  readonly now: number;
}) {
  const since = changedSinceOf(pullRequest);
  return (
    <ListItem>
      <Router.Link
        {...ROW_DATA}
        to={reviewOf(project, {
          _tag: 'PullRequest',
          number: pullRequest.number,
        })}
        className={rowClass({ lines: 2 })}
      >
        <span className="w-10 shrink-0 font-mono text-caption text-muted-foreground tabular-nums">
          #{pullRequest.number}
        </span>
        <ListText>
          <ListTitle>{pullRequest.title}</ListTitle>
          <span className="truncate text-caption text-muted-foreground">
            {since === null ? (
              captionOfPullRequest(pullRequest, now)
            ) : (
              <span className="text-destructive">{since}</span>
            )}
          </span>
        </ListText>
        <span className="flex shrink-0 items-center gap-2 max-sm:hidden">
          <Lines added={pullRequest.added} removed={pullRequest.removed} />
          {pullRequest.draft && <Badge variant="outline">Draft</Badge>}
        </span>
      </Router.Link>
    </ListItem>
  );
}

function Unread({ project }: { readonly project: ProjectPullRequests }) {
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>Can’t read its pull requests</ListTitle>
          <span className="text-caption text-muted-foreground">
            {project.message}
          </span>
        </ListText>
      </div>
    </ListItem>
  );
}

export function PullRequestList({
  projects,
  grouped,
  now,
  empty,
}: {
  readonly projects: ReadonlyArray<ProjectPullRequests>;
  readonly grouped: boolean;
  readonly now: number;
  readonly empty: ReactNode;
}) {
  const shown = projects.filter(
    (one) => one.message !== null || one.pullRequests.length > 0,
  );
  if (shown.length === 0) return <>{empty}</>;
  return (
    <div className="flex flex-col gap-5">
      {shown.map((project) => (
        <ListSection
          key={project.project}
          className="mt-0"
          title={
            grouped
              ? `${project.name} · ${project.pullRequests.length}`
              : undefined
          }
        >
          <List navigable aria-label={`Pull requests of ${project.name}`}>
            {project.message !== null && <Unread project={project} />}
            {project.pullRequests.map((pullRequest) => (
              <Row
                key={pullRequest.number}
                project={project.project}
                pullRequest={pullRequest}
                now={now}
              />
            ))}
          </List>
        </ListSection>
      ))}
    </div>
  );
}

export function NoPullRequests({ children }: { readonly children: ReactNode }) {
  return (
    <Empty>
      <EmptyIcon>
        <GitPullRequestIcon />
      </EmptyIcon>
      <EmptyTitle>No pull requests here</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  );
}

export function PullRequestsLoading() {
  return (
    <div aria-busy>
      <List aria-label="Pull requests">
        {[0, 1].map((key) => (
          <ListItem key={key}>
            <div className={rowClass({ lines: 2, press: false })}>
              <Skeleton className="h-3 w-8" />
              <ListText>
                <Skeleton className="h-4 w-64" />
                <Skeleton className="mt-1 h-3 w-40" />
              </ListText>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
