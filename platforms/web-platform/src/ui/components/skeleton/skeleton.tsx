import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { SKELETON_CLASS } from './styles.ts';

/*
 * A muted block in the shape of content still loading, so the page keeps
 * its layout and nothing jumps when the content lands. It is only drawn:
 * screen readers skip it, and whatever holds it says it is loading.
 */

export type SkeletonProps = Omit<
  ComponentProps<'div'>,
  'className' | 'children'
> & {
  /** Its size and shape, such as `h-4 w-48` for a line. Added last, so it wins. */
  readonly className?: string;
};

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      {...props}
      className={cn(SKELETON_CLASS, className)}
    />
  );
}
