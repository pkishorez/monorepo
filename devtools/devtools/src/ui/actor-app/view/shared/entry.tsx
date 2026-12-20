import { ChevronRightIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

const GROUP =
  'flex min-w-0 flex-col divide-y divide-border overflow-hidden rounded-card border border-border bg-card';

const ROW =
  'flex min-h-11 w-full min-w-0 items-center gap-2.5 px-2.5 py-1 text-left pointer-coarse:min-h-12';

const PICK =
  'cursor-pointer transition-colors duration-100 ease-out select-none data-active:bg-foreground/6 [-webkit-tap-highlight-color:transparent]';

const ICON = {
  plain: 'bg-muted text-muted-foreground in-data-active:bg-background',
  strong: 'bg-primary/10 text-primary',
  faint: 'border border-dashed border-border text-muted-foreground',
} as const;

export function Entries({
  id,
  label,
  still = false,
  children,
}: {
  readonly id?: string;
  readonly label: string;
  readonly still?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div
      id={id}
      role={still ? 'list' : 'listbox'}
      aria-label={label}
      className={cn(GROUP, still && 'border-dashed bg-transparent')}
    >
      {children}
    </div>
  );
}

export function Entry({
  id,
  icon,
  tone = 'plain',
  title,
  caption,
  end,
  active = false,
  dim = false,
  disabled = false,
  onPick,
  onPoint,
}: {
  readonly id?: string;
  readonly icon: ReactNode;
  readonly tone?: keyof typeof ICON;
  readonly title: string;
  readonly caption?: ReactNode;
  readonly end?: ReactNode;
  readonly active?: boolean;
  readonly dim?: boolean;
  readonly disabled?: boolean;
  readonly onPick?: () => void;
  readonly onPoint?: () => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (active) row.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);
  const still = onPick === undefined && !disabled;
  return (
    <div
      ref={row}
      id={id}
      role={still ? 'listitem' : 'option'}
      aria-selected={still ? undefined : active}
      aria-disabled={disabled || undefined}
      data-active={active || undefined}
      className={cn(ROW, onPick !== undefined && !disabled && PICK)}
      onClick={disabled ? undefined : onPick}
      onPointerMove={active || disabled ? undefined : onPoint}
    >
      <span
        aria-hidden
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-md [&_svg]:size-4',
          ICON[tone],
        )}
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'truncate text-control leading-5 font-medium',
            still || dim || disabled
              ? 'text-muted-foreground'
              : 'text-foreground',
          )}
        >
          {title}
        </span>
        {caption !== undefined && (
          <span className="truncate text-caption leading-4 text-muted-foreground">
            {caption}
          </span>
        )}
      </span>
      {end}
    </div>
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
