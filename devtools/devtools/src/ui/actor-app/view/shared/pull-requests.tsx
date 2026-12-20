import {
  CheckIcon,
  CircleCheckBigIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleXIcon,
  GitPullRequestIcon,
  MessageSquareIcon,
  MessageSquareWarningIcon,
} from 'lucide-react';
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
import { Avatar } from '@kestack/web-platform/ui/components/avatar';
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
import { Progress } from '@kestack/web-platform/ui/components/progress';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import type {
  ProjectPullRequests,
  PullRequest,
  PullRequestFilter,
} from '../../../../server/rpc/contract/index.js';
import { reviewOf } from '../../../routes.js';
import {
  FILTERS,
  linesOf,
  pullRequestRowOf,
  type MyReviewRow,
  type ProgressRow,
  type PullRequestRow,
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

const SAID_ICONS = {
  approved: CheckIcon,
  'changes-requested': MessageSquareWarningIcon,
  commented: MessageSquareIcon,
} as const;

export function MyReviewSaid({
  review,
  ago = false,
  className,
}: {
  readonly review: MyReviewRow;
  readonly ago?: boolean;
  readonly className?: string;
}) {
  const Icon = SAID_ICONS[review.tag];
  return (
    <span
      title={review.full}
      className={cn(
        'flex min-w-0 items-center gap-1 text-caption whitespace-nowrap',
        review.tag === 'approved'
          ? 'text-(--change-added)'
          : review.tag === 'changes-requested'
            ? 'text-(--change-modified)'
            : 'text-muted-foreground',
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">
        {review.said}
        {ago && ` · ${review.ago}`}
      </span>
    </span>
  );
}

function Signals({ row }: { readonly row: PullRequestRow }) {
  return (
    <>
      {row.decision !== null && (
        <span
          title={row.decision.said}
          className={cn(
            'flex shrink-0',
            row.decision.tag === 'approved'
              ? 'text-(--change-added)'
              : 'text-(--change-modified)',
          )}
        >
          {row.decision.tag === 'approved' ? (
            <CircleCheckIcon aria-hidden className="size-3.5" />
          ) : (
            <MessageSquareWarningIcon aria-hidden className="size-3.5" />
          )}
          <span className="sr-only">{row.decision.said}</span>
        </span>
      )}
      {row.checks !== null && (
        <span
          title={row.checks.said}
          className={cn(
            'flex shrink-0',
            row.checks.tag === 'failing'
              ? 'text-destructive'
              : row.checks.tag === 'pending'
                ? 'text-(--change-modified)'
                : 'text-muted-foreground',
          )}
        >
          {row.checks.tag === 'failing' ? (
            <CircleXIcon aria-hidden className="size-3.5" />
          ) : row.checks.tag === 'pending' ? (
            <CircleDotIcon aria-hidden className="size-3.5" />
          ) : (
            <CircleCheckBigIcon aria-hidden className="size-3.5" />
          )}
          <span className="sr-only">{row.checks.said}</span>
        </span>
      )}
    </>
  );
}

function Reviewing({
  progress,
  myReview,
}: {
  readonly progress: ProgressRow;
  readonly myReview: MyReviewRow | null;
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col gap-1 @2xl/page:w-40 @2xl/page:flex-none">
      <span
        className={cn(
          'flex items-center gap-1 text-caption tabular-nums',
          progress._tag === 'NotStarted'
            ? 'text-muted-foreground'
            : progress._tag === 'Reviewed'
              ? 'text-(--change-added)'
              : 'text-foreground',
        )}
      >
        {progress._tag === 'NotStarted' && 'Not started'}
        {progress._tag === 'Reviewed' && (
          <>
            <CheckIcon aria-hidden className="size-3.5" /> Reviewed
          </>
        )}
        {progress._tag === 'Reviewing' && progress.said}
      </span>
      <span
        className={cn(
          'h-[18px] items-center gap-2',
          progress._tag === 'Reviewing' || myReview !== null
            ? 'flex'
            : 'hidden @2xl/page:flex',
        )}
      >
        {progress._tag === 'Reviewing' && (
          <>
            <Progress
              value={progress.reviewed}
              max={progress.total}
              label="Reviewed"
              className="w-12 shrink-0"
            />
            {progress.changed !== null && (
              <span
                title={progress.changed.full}
                className="truncate text-caption text-(--change-modified) tabular-nums"
              >
                {progress.changed.said}
              </span>
            )}
          </>
        )}
        {myReview !== null &&
          (progress._tag !== 'Reviewing' || progress.changed === null) && (
            <MyReviewSaid review={myReview} />
          )}
      </span>
    </span>
  );
}

function When({ row }: { readonly row: PullRequestRow }) {
  return (
    <span className="hidden w-32 shrink-0 flex-col items-end text-caption whitespace-nowrap text-muted-foreground tabular-nums @2xl/page:flex">
      <time dateTime={row.updated.at} title={row.updated.full}>
        {row.updated.said}
      </time>
      <time dateTime={row.opened.at} title={row.opened.full}>
        {row.opened.said}
      </time>
    </span>
  );
}

function Size({ row }: { readonly row: PullRequestRow }) {
  return (
    <span className="flex shrink-0 flex-row-reverse items-center gap-2 text-caption whitespace-nowrap tabular-nums @2xl/page:w-20 @2xl/page:flex-col @2xl/page:items-end @2xl/page:gap-0">
      <span className="flex gap-2 font-mono">
        <span className="text-(--change-added)">{row.added}</span>
        <span className="text-(--change-deleted)">{row.removed}</span>
      </span>
      <span className="text-muted-foreground">{row.files}</span>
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
  const row = pullRequestRowOf(pullRequest, now);
  return (
    <ListItem divider="glyph">
      <Router.Link
        {...ROW_DATA}
        to={reviewOf(project, {
          _tag: 'PullRequest',
          number: pullRequest.number,
        })}
        className={cn(
          rowClass({ lines: 2 }),
          'items-start py-3 @2xl/page:items-center @2xl/page:py-2.5',
        )}
      >
        <Avatar
          name={row.author}
          src={row.avatar}
          className="mt-0.5 size-9 @2xl/page:mt-0"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-2.5 @2xl/page:flex-row @2xl/page:items-center @2xl/page:gap-4">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex min-w-0 items-start gap-1.5 @2xl/page:items-center">
              <span
                title={row.title}
                className="line-clamp-2 text-control font-medium @2xl/page:truncate"
              >
                {row.title}
              </span>
              <span className="flex h-lh shrink-0 items-center gap-1.5 text-control empty:hidden">
                {row.draft && <Badge variant="outline">Draft</Badge>}
                <Signals row={row} />
              </span>
            </span>
            <span className="truncate text-caption text-muted-foreground">
              <span className="tabular-nums">{row.number}</span> · {row.author}
              {row.asked !== null && <> · {row.asked}</>}
              <span className="hidden @2xl/page:inline"> · {row.branches}</span>
            </span>
            <span className="truncate text-caption text-muted-foreground @2xl/page:hidden">
              {row.branches} ·{' '}
              <time dateTime={row.updated.at} title={row.updated.full}>
                {row.updated.said}
              </time>
            </span>
          </span>
          <span className="flex items-start gap-4 @2xl/page:contents">
            <Reviewing progress={row.progress} myReview={row.myReview} />
            <Size row={row} />
            <When row={row} />
          </span>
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

export function NoPullRequests({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <Empty>
      <EmptyIcon>
        <GitPullRequestIcon />
      </EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  );
}

export function PullRequestsLoading() {
  return (
    <div aria-busy aria-label="Loading pull requests">
      <List aria-label="Pull requests">
        {[0, 1, 2].map((key) => (
          <ListItem key={key} divider="glyph">
            <div
              className={cn(
                rowClass({ lines: 2, press: false }),
                'items-start py-3 @2xl/page:items-center @2xl/page:py-2.5',
              )}
            >
              <Skeleton className="mt-0.5 size-9 shrink-0 rounded-full @2xl/page:mt-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-2.5 @2xl/page:flex-row @2xl/page:items-center @2xl/page:gap-4">
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 py-0.5">
                  <Skeleton className="h-3.5 w-3/4 max-w-72" />
                  <Skeleton className="h-3 w-1/2 max-w-48" />
                  <Skeleton className="h-3 w-1/3 @2xl/page:hidden" />
                </span>
                <span className="flex items-start gap-4 @2xl/page:contents">
                  <span className="flex w-full flex-col gap-2 py-0.5 @2xl/page:w-40 @2xl/page:shrink-0">
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-1.5 w-12" />
                  </span>
                  <span className="flex shrink-0 flex-row-reverse items-center gap-2 py-0.5 @2xl/page:w-20 @2xl/page:flex-col @2xl/page:items-end @2xl/page:gap-1.5">
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-3 w-10" />
                  </span>
                  <span className="hidden w-32 shrink-0 flex-col items-end gap-1.5 py-0.5 @2xl/page:flex">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-3 w-20" />
                  </span>
                </span>
              </span>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
