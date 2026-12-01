import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  Details,
  Progress,
  StepRow,
  Steps,
  useRising,
} from '../../../view/shared/index.ts';
import type { VideoScreenShape } from '../logic/shared/index.ts';
import { progressOf, stepsOf } from '../logic/shared/selectors/index.ts';

type Self = ViewPropsOf<typeof VideoScreenShape>;

export function Title({ title }: { readonly title: string | null }) {
  return (
    <span
      title={title ?? undefined}
      className="line-clamp-2 block min-h-[2lh] @[40rem]/screen:line-clamp-1 @[40rem]/screen:min-h-[1lh]"
    >
      {title ?? (
        <>
          <Skeleton className="my-1 h-[calc(1lh-0.5rem)] w-11/12" />
          <Skeleton className="my-1 h-[calc(1lh-0.5rem)] w-2/3 @[40rem]/screen:hidden" />
        </>
      )}
    </span>
  );
}

function Block({
  label,
  percent,
  bar,
  latest,
}: {
  readonly label: ReactNode;
  readonly percent: ReactNode;
  readonly bar: ReactNode;
  readonly latest: ReactNode;
}) {
  return (
    <div className="mt-5 flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        {label}
        <span className="w-[4ch] shrink-0 text-right text-caption text-muted-foreground tabular-nums">
          {percent}
        </span>
      </div>
      {bar}
      {latest}
    </div>
  );
}

export function LoadingBlock() {
  return (
    <Block
      label={<Skeleton className="my-[3px] h-3.5 w-32" />}
      percent={null}
      bar={<Skeleton className="h-1 w-full rounded-full" />}
      latest={<Skeleton className="my-[3px] h-3 w-48" />}
    />
  );
}

export function ProgressBlock(self: Self) {
  const now = progressOf(self);
  const overall = useRising(
    `${self.model.key}/${self.model.id}`,
    now?.overall ?? 0,
  );
  if (now === null) return null;
  return (
    <Block
      label={
        <p role="status" className="min-w-0 truncate text-label">
          {now.label}
        </p>
      }
      percent={`${Math.round(overall * 100)}%`}
      bar={
        <Progress
          value={overall}
          label={now.label}
          tone={now.stopped ? 'muted' : 'default'}
        />
      }
      latest={
        <p className="h-[1lh] truncate text-caption text-muted-foreground">
          {now.latest}
        </p>
      }
    />
  );
}

export function StepList(self: Self) {
  return (
    <Steps label="Steps">
      {stepsOf(self).map((row) => (
        <StepRow key={row.step} mark={row.mark} title={row.title} />
      ))}
    </Steps>
  );
}

export function StepsAndLog({
  log,
  ...self
}: Self & { readonly log: ReactNode }) {
  return (
    <Details label={log === null ? 'Steps' : 'Steps and log'}>
      <StepList {...self} />
      {log !== null && <div className="mt-3">{log}</div>}
    </Details>
  );
}
