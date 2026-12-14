import type { ComponentProps } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';
import { useImmersive } from './host.js';

export const SCREEN_EDGES =
  '[--safe-top:var(--screen-top)] [--safe-right:var(--screen-right)] [--safe-bottom:var(--screen-bottom)] [--safe-left:var(--screen-left)]';

export type ImmersiveProps = ComponentProps<'div'> & {
  readonly shown?: boolean;
};

export function Immersive({
  shown = true,
  className,
  ...props
}: ImmersiveProps) {
  useImmersive(shown);
  return (
    <div
      {...props}
      className={cn('fixed inset-0 z-overlay', SCREEN_EDGES, className)}
    />
  );
}
