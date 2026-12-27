import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { SKELETON_CLASS } from './styles.ts';

export type SkeletonProps = Omit<
  ComponentProps<'div'>,
  'className' | 'children'
> & {
  /** Its size and shape, such as `h-4 w-48` for a line, added last so it wins. */
  readonly className?: string;
};

/**
 * A muted block in the shape of content still loading, so nothing jumps when it lands.
 *
 * It fades in only after half a second, so a quick load shows no loading at all.
 * Screen readers skip it: whatever holds it says it is loading.
 */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      {...props}
      className={cn(SKELETON_CLASS, className)}
    />
  );
}
