import type { ComponentProps } from 'react';
import { ChevronDownIcon, FlaskConicalIcon } from 'lucide-react';
import type { Line } from '../logic/shared/index.js';
import { StatusLine } from './shared/index.js';

const FAKE =
  'mt-1 inline-flex h-6 items-center gap-1.5 rounded-full bg-[oklch(0.85_0.14_85/0.3)] px-2.5 text-caption font-medium text-[oklch(0.45_0.11_70)] dark:bg-[oklch(0.8_0.14_85/0.18)] dark:text-[oklch(0.88_0.13_88)]';

export function TitleButton({
  title,
  line,
  fake = false,
  ...props
}: {
  readonly title: string;
  readonly line: Line;
  readonly fake?: boolean;
} & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      {...props}
      className="relative flex max-w-full min-w-0 flex-col items-start rounded-control text-left outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out before:absolute before:-inset-x-2 before:-inset-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring active:opacity-60"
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
      {fake ? (
        <span className={FAKE}>
          <FlaskConicalIcon aria-hidden className="size-3.5" />
          Fake mode
        </span>
      ) : (
        <StatusLine line={line} />
      )}
    </button>
  );
}
