import type { ComponentProps, ReactNode } from 'react';
import { Pressable } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';

export function Tile({
  icon,
  name,
  line = null,
  tone = 'app',
  ...props
}: Omit<ComponentProps<typeof Pressable>, 'children' | 'className'> & {
  readonly icon: ReactNode;
  readonly name: string;
  readonly line?: ReactNode;
  readonly tone?: 'app' | 'away' | 'add';
}) {
  const isAdd = tone === 'add';
  return (
    <Pressable
      {...props}
      className="group flex w-18 flex-col items-center gap-1.5 rounded-card text-center focus-visible:outline-offset-4"
    >
      <span
        className={cn(
          'relative grid size-18 place-items-center rounded-card transition-colors duration-150 ease-out [&_svg]:size-7',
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
    </Pressable>
  );
}
