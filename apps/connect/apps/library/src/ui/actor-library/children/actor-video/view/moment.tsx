import { Pressable } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { clock } from '../../../shared/index.ts';

export function Moment({
  at,
  isNow = false,
  children,
  onPick,
}: {
  readonly at: number;
  readonly isNow?: boolean;
  readonly children: string;
  readonly onPick: (at: number) => void;
}) {
  return (
    <Pressable
      aria-current={isNow ? 'true' : undefined}
      className={cn(
        'flex min-h-11 w-full items-baseline gap-3 rounded-control px-2 py-2.5 text-left [--press-weight:0.6] hover:bg-foreground/5 focus-visible:-outline-offset-2',
        isNow && 'bg-foreground/8',
      )}
      onClick={() => onPick(at)}
    >
      <span className="w-12 shrink-0 text-caption text-muted-foreground tabular-nums">
        {clock(at)}
      </span>
      <span className="min-w-0 flex-1 text-body text-pretty wrap-anywhere">
        {children}
      </span>
    </Pressable>
  );
}
