import { CheckIcon, XIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { PartMark } from '../shape.ts';

export function Marker({
  mark,
  number,
}: {
  readonly mark: PartMark;
  readonly number: number;
}) {
  return (
    <span aria-hidden className="flex h-lh shrink-0 items-center text-control">
      <span
        className={cn(
          'grid size-5 shrink-0 place-items-center rounded-full text-caption tabular-nums',
          mark === 'Now'
            ? 'bg-foreground text-background'
            : 'text-muted-foreground',
          mark === 'Failed' && 'text-destructive',
        )}
      >
        {mark === 'Done' ? (
          <CheckIcon className="size-3.5" />
        ) : mark === 'Failed' ? (
          <XIcon className="size-3.5" />
        ) : (
          number
        )}
      </span>
    </span>
  );
}
