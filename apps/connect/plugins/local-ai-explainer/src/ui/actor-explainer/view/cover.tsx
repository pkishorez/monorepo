import { cn } from '@kestack/web-platform/ui/foundations';
import { cardOf, type Job } from '../logic/shared/index.ts';
import type { Self } from './props.ts';

export function Cover({
  self,
  job,
  index,
  className,
}: {
  readonly self: Self;
  readonly job: Job;
  readonly index: number;
  readonly className: string;
}) {
  const image = cardOf(self, job, index)?.image;
  return (
    <span
      aria-hidden
      className={cn(
        'flex aspect-video shrink-0 items-center justify-center overflow-hidden bg-muted text-muted-foreground',
        className,
      )}
    >
      {image ? (
        <img src={image} alt="" className="size-full object-cover" />
      ) : (
        <span className="text-label tabular-nums">{index + 1}</span>
      )}
    </span>
  );
}
