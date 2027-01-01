import type { ReactNode } from 'react';
import { CheckIcon, XIcon } from 'lucide-react';
import { type Colour, strong } from '../../../../shared/colours/index.ts';

export const MOVE = { duration: 0.6, ease: [0.65, 0, 0.35, 1] } as const;
export const RULE = 'border-foreground/10 last:border-b-0';

export function Columns({
  columns,
  names,
  children,
}: {
  readonly columns: string;
  readonly names: readonly ReactNode[];
  readonly children: ReactNode;
}) {
  return (
    <div className="lit -mx-1 rounded-card px-4 pt-4 pb-1.5 text-label leading-snug font-normal @2xl/page:-mx-6 @2xl/page:px-6 @2xl/page:pt-5 @2xl/page:pb-2 @2xl/page:text-[0.9375rem]">
      <div
        className={`grid ${columns} gap-x-3 border-b border-foreground/15 pb-3 text-caption text-muted-foreground`}
      >
        {names.map((name, i) => (
          <span key={i}>{name}</span>
        ))}
      </div>
      {children}
    </div>
  );
}

export function Shown({
  when,
  className = '',
  children,
}: {
  readonly when: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={`transition-opacity duration-300 ease-out ${when ? '' : 'opacity-0'} ${className}`}
    >
      {children}
    </span>
  );
}

export function Dot({
  colour,
  children,
}: {
  readonly colour: Colour;
  readonly children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-2">
      <span
        className="size-2.5 shrink-0 rounded-full"
        style={{ background: strong(colour) }}
      />
      {children}
    </span>
  );
}

export function Verdict({
  isGood,
  children,
}: {
  readonly isGood: boolean;
  readonly children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-1.5 font-medium">
      {isGood ? (
        <CheckIcon className="size-4 shrink-0" strokeWidth={2.5} />
      ) : (
        <XIcon className="size-4 shrink-0 text-(--rose)" strokeWidth={2.5} />
      )}
      {children}
    </span>
  );
}
