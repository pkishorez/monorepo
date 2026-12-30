import { useId } from 'react';
import type { ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';

export const CONTROL_ROW = cn(
  'flex min-h-14 w-full cursor-pointer items-center gap-3 py-2 text-left select-none',
  'press [--press-weight:0.6] pointer-fine:[--press-weight:0] not-data-disabled:hover:bg-foreground/5',
  'data-disabled:cursor-not-allowed',
  'touch-manipulation [-webkit-tap-highlight-color:transparent]',
  '[-webkit-touch-callout:none]',
);

const isSaid = (caption: ReactNode) =>
  caption !== undefined && caption !== null;

export const useControlName = (caption: ReactNode) => {
  const id = useId();
  return {
    'aria-labelledby': `${id}-title`,
    'aria-describedby': isSaid(caption) ? `${id}-caption` : undefined,
  };
};

export function ControlWords({
  title,
  caption,
  name,
}: {
  readonly title: ReactNode;
  readonly caption?: ReactNode;
  readonly name: ReturnType<typeof useControlName>;
}) {
  return (
    <span className="min-w-0 flex-1">
      <span
        id={name['aria-labelledby']}
        className="block text-control text-pretty wrap-anywhere in-data-disabled:text-muted-foreground"
      >
        {title}
      </span>
      {isSaid(caption) && (
        <span
          id={name['aria-describedby']}
          className="block text-caption text-pretty text-muted-foreground"
        >
          {caption}
        </span>
      )}
    </span>
  );
}
