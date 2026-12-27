import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Tile({
  icon,
  name,
  line = null,
  tone = 'app',
  ...props
}: Omit<ComponentProps<'button'>, 'children' | 'className'> & {
  readonly icon: ReactNode;
  readonly name: string;
  readonly line?: ReactNode;
  readonly tone?: 'app' | 'away' | 'add';
}) {
  const isAdd = tone === 'add';
  return (
    <button
      type="button"
      {...props}
      className="group flex w-18 touch-manipulation flex-col items-center gap-1.5 rounded-card text-center outline-none select-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
    >
      <span
        className={cn(
          'relative grid size-18 place-items-center rounded-card transition-[background-color,color,scale] duration-150 ease-out motion-safe:group-active:scale-97 [&_svg]:size-7',
          isAdd
            ? 'border border-dashed border-foreground/25 text-muted-foreground group-hover:bg-foreground/5'
            : 'bg-foreground/7 group-hover:bg-foreground/10',
          tone === 'away' && 'text-muted-foreground',
        )}
      >
        {icon}
      </span>
      <span className="flex max-w-full flex-col text-caption">
        <span
          className={cn(
            'truncate font-medium',
            tone !== 'app' && 'text-muted-foreground',
          )}
        >
          {name}
        </span>
        {line}
      </span>
    </button>
  );
}
