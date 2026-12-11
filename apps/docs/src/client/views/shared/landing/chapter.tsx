import type { ReactNode } from 'react';
import { Stop } from '../../field/index.ts';
import type { ShapeName } from '../../field/index.ts';

export function Chapter({
  shape,
  side,
  number,
  label,
  id,
  title,
  children,
}: {
  readonly shape: ShapeName;
  readonly side: 'left' | 'right';
  readonly number?: number;
  readonly label: string;
  readonly id: string;
  readonly title: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Stop shape={shape} side={side} tight aria-labelledby={id}>
      <p className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
        {number !== undefined && (
          <span className="tabular-nums">{`${number}`.padStart(2, '0')}</span>
        )}
        <span aria-hidden className="h-px w-8 bg-border" />
        {label}
      </p>
      <h2
        id={id}
        className="mt-4 text-4xl font-semibold tracking-tight text-balance sm:mt-5 sm:text-5xl"
      >
        {title}
      </h2>
      {children}
    </Stop>
  );
}
