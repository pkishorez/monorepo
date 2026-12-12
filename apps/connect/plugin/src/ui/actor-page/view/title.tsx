import type { ComponentProps } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import type { Line } from '../logic/shared/index.js';
import { StatusLine } from './shared/index.js';

export function TitleButton({
  title,
  line,
  ...props
}: {
  readonly title: string;
  readonly line: Line;
} & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      {...props}
      className="relative flex max-w-full min-w-0 flex-col items-start rounded-md text-left outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out before:absolute before:-inset-x-2 before:-inset-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring active:opacity-60"
    >
      <span className="flex max-w-full min-w-0 items-center gap-1">
        <span className="truncate text-[1.625rem]/8 font-semibold tracking-[-0.015em]">
          {title}
        </span>
        <ChevronDownIcon
          aria-hidden
          strokeWidth={2.25}
          className="mt-1 size-4.5 shrink-0 text-muted-foreground"
        />
      </span>
      <StatusLine line={line} />
    </button>
  );
}
