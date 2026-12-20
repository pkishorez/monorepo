import { ChevronRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

const CARD =
  'flex min-h-14 w-full min-w-0 items-center gap-3 rounded-card border px-3 py-2 text-left';

const PRESS =
  'border-border bg-card transition-colors duration-150 ease-out outline-none select-none hover:bg-muted active:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none';

const STILL = 'border-dashed border-border text-muted-foreground';

const ICON = {
  plain: 'bg-muted text-muted-foreground',
  strong: 'bg-primary/10 text-primary',
  faint: 'border border-dashed border-border text-muted-foreground',
} as const;

export function Entries({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <ul aria-label={label} className="flex min-w-0 flex-col gap-2">
      {children}
    </ul>
  );
}

export function Entry({
  icon,
  tone = 'plain',
  title,
  caption,
  end,
  onClick,
  disabled = false,
}: {
  readonly icon: ReactNode;
  readonly tone?: keyof typeof ICON;
  readonly title: string;
  readonly caption: ReactNode;
  readonly end?: ReactNode;
  readonly onClick?: () => void;
  readonly disabled?: boolean;
}) {
  const inside = (
    <>
      <span
        aria-hidden
        className={cn(
          'grid size-9 shrink-0 place-items-center rounded-control [&_svg]:size-4',
          ICON[tone],
        )}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'truncate text-control font-medium',
            onClick === undefined || disabled
              ? 'text-muted-foreground'
              : 'text-foreground',
          )}
        >
          {title}
        </span>
        <span className="truncate text-caption text-muted-foreground">
          {caption}
        </span>
      </span>
      {end}
    </>
  );
  return (
    <li className="min-w-0">
      {onClick === undefined ? (
        <div className={cn(CARD, STILL)}>{inside}</div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          className={cn(CARD, disabled ? STILL : PRESS)}
          onClick={onClick}
        >
          {inside}
        </button>
      )}
    </li>
  );
}

export function GoIn() {
  return (
    <ChevronRightIcon
      aria-hidden
      className="size-4 shrink-0 text-muted-foreground"
    />
  );
}
