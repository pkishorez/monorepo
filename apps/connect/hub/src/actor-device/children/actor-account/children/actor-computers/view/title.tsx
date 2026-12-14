import type { ComponentProps, ReactNode } from 'react';
import { ChevronDownIcon } from 'lucide-react';

const TITLE_TEXT =
  'truncate text-[1.625rem]/8 font-semibold tracking-[-0.015em]';

const LINE =
  'flex h-5 max-w-full min-w-0 items-center text-caption/5 font-normal tabular-nums tracking-normal text-muted-foreground';

export function Heading({ children }: { readonly children: ReactNode }) {
  return <h1 className="flex min-w-0 flex-1 pl-3">{children}</h1>;
}

export function Title({ title }: { readonly title: string }) {
  return (
    <span className="flex min-w-0 flex-col items-start">
      <span className={TITLE_TEXT}>{title}</span>
      <span className={LINE} />
    </span>
  );
}

export function TitleButton({
  title,
  line,
  ...props
}: {
  readonly title: string;
  readonly line: ReactNode;
} & ComponentProps<'button'>) {
  return (
    <button
      type="button"
      {...props}
      className="relative flex max-w-full min-w-0 flex-col items-start rounded-md text-left outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out before:absolute before:-inset-x-2 before:-inset-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring active:opacity-60"
    >
      <span className="flex max-w-full min-w-0 items-center gap-1">
        <span className={TITLE_TEXT}>{title}</span>
        <ChevronDownIcon
          aria-hidden
          strokeWidth={2.25}
          className="mt-1 size-4.5 shrink-0 text-muted-foreground"
        />
      </span>
      <span className={LINE}>{line}</span>
    </button>
  );
}
