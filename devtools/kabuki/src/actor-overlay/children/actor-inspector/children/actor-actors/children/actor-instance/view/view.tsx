import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Actions } from '../../../../../view/shared/index.ts';
import {
  instanceActions,
  instanceHeading,
  instanceParts,
  runningWorkers,
} from '../shared/index.ts';
import type { InstanceShape, Running } from '../shape.ts';
import { Value } from './value.tsx';

type BodyProps = ViewPropsOf<typeof InstanceShape>;

const CARD = 'overflow-hidden rounded-card ring-1 ring-border';

function Section({
  title,
  end,
  children,
}: {
  readonly title: string;
  readonly end?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <div className="flex min-h-control-xs items-center justify-between gap-2">
        <h3 className="text-caption text-muted-foreground">{title}</h3>
        {end}
      </div>
      {children}
    </section>
  );
}

function Workers({ running }: { readonly running: ReadonlyArray<Running> }) {
  if (running.length === 0)
    return (
      <p className="text-caption text-muted-foreground">None running now.</p>
    );
  return (
    <ul
      className={cn(
        CARD,
        'grid grid-cols-[minmax(0,max-content)_minmax(0,1fr)_auto] gap-x-4 divide-y divide-border',
      )}
    >
      {running.map((worker) => (
        <li
          key={worker.id}
          className="col-span-full grid min-h-row grid-cols-subgrid items-baseline px-4 py-2 text-control"
        >
          <span className="truncate">{worker.name}</span>
          <span
            title={worker.key ?? undefined}
            className="truncate text-label font-normal text-muted-foreground tabular-nums"
          >
            {worker.key}
          </span>
          <span
            className={cn(
              'text-label font-normal',
              worker.status === 'failed'
                ? 'text-destructive'
                : 'text-muted-foreground',
            )}
          >
            {worker.status}
          </span>
          {worker.failure !== null && (
            <span className="col-span-full text-caption text-pretty text-destructive">
              {worker.failure}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      {[3, 2].map((rows, at) => (
        <div key={at} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-16" />
          <div className={cn(CARD, 'flex flex-col divide-y divide-border')}>
            {Array.from({ length: rows }, (_, row) => (
              <div key={row} className="flex min-h-row items-center gap-4 px-4">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-3 w-32" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Heading({
  heading: { name, key, state },
  isScreen,
}: {
  readonly heading: ReturnType<typeof instanceHeading>;
  readonly isScreen: boolean;
}) {
  const back = <StackBack label="Back to the Actors" />;
  const badge = state !== null && (
    <Badge variant="secondary" className="h-5 shrink-0">
      {state}
    </Badge>
  );
  if (isScreen)
    return (
      <Header>
        {back}
        <HeaderTitle subtitle={key}>{name}</HeaderTitle>
        <span className="flex shrink-0 pe-3">{badge}</span>
      </Header>
    );
  return (
    <header className="flex min-h-12 shrink-0 items-center gap-1 pe-4 ps-1">
      {back}
      <div className="flex min-w-0 flex-1 items-baseline gap-2">
        <h2 className="shrink-0 text-control font-medium">{name}</h2>
        {key !== null && (
          <span
            title={key}
            className="min-w-0 truncate text-label font-normal text-muted-foreground tabular-nums"
          >
            {key}
          </span>
        )}
      </div>
      {badge}
    </header>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const heading = instanceHeading(self);
  const parts = instanceParts(self);
  const running = runningWorkers(self);
  const actions = instanceActions(self);
  const now = actions?.filter(({ can }) => can) ?? [];
  const later = actions?.filter(({ can }) => !can) ?? [];
  const onRun = (tag: string, payload: unknown) =>
    send({ _tag: 'Ran', message: { ...(payload as object), _tag: tag } });
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Heading heading={heading} isScreen={props.wide === 'trail'} />
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
        <div className="flex flex-col gap-6 pt-1">
          {heading.description !== null && (
            <p className="max-w-prose text-caption text-pretty text-muted-foreground">
              {heading.description}
            </p>
          )}
          {parts === null ? (
            <Loading />
          ) : (
            parts.map((part) => (
              <Section
                key={part.title}
                title={part.title}
                end={
                  <CopyButton
                    size="icon-xs"
                    label={`Copy the ${part.title} as JSON`}
                    text={() => JSON.stringify(part.value, null, 2)}
                  />
                }
              >
                <div className={cn(CARD, 'font-mono text-caption')}>
                  <Value value={part.value} />
                </div>
              </Section>
            ))
          )}
          {running !== null && (
            <Section title="Workers">
              <Workers running={running} />
            </Section>
          )}
          {model.problem !== null && (
            <p role="alert" className="text-caption text-destructive">
              {model.problem}
            </p>
          )}
          {now.length > 0 && (
            <Actions
              name={heading.name}
              title="Now"
              actions={now}
              onRun={onRun}
            />
          )}
          {later.length > 0 && (
            <Actions
              name={heading.name}
              title="Not now"
              actions={later}
              onRun={onRun}
            />
          )}
          {actions !== null && actions.length === 0 && (
            <Section title="Actions">
              <p className="text-caption text-muted-foreground">
                None. A Message with a description shows here, to send.
              </p>
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
