import type { ReactNode } from 'react';
import { ListDot } from '@kestack/web-platform/ui/blocks/list';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import { cn } from '@kestack/web-platform/ui/foundations';

export const ROW_TEXT =
  'flex min-h-row min-w-0 flex-1 items-center gap-3 rounded-control px-2 text-start [&_[data-list-lead]]:self-center';

export function RowText({
  tone,
  title,
  note = null,
  isAbout = false,
}: {
  readonly tone: StatusTone;
  readonly title: string;
  readonly note?: string | null;
  readonly isAbout?: boolean;
}) {
  return (
    <>
      <ListDot tone={tone} />
      <span className="flex min-w-0 flex-1 items-baseline gap-3">
        <span
          className={cn(
            'max-w-[60%] shrink-0 truncate text-control font-medium',
            tone === 'idle' && 'text-muted-foreground',
          )}
        >
          {title}
        </span>
        {note !== null && (
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-caption text-muted-foreground tabular-nums',
              isAbout && 'hidden @md/page:block',
            )}
          >
            {note}
          </span>
        )}
      </span>
    </>
  );
}

export const ROW_LINK =
  'outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/5 pointer-fine:hover:bg-foreground/5';

export function Row({
  isShown = false,
  text,
  end = null,
  action,
}: {
  readonly isShown?: boolean;
  readonly text: ReactNode;
  readonly end?: ReactNode;
  readonly action: ReactNode;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-1 rounded-control pe-1',
        isShown && 'bg-foreground/8',
      )}
    >
      {text}
      <span className="flex shrink-0 items-center text-caption text-muted-foreground">
        {end}
      </span>
      {action}
    </div>
  );
}
