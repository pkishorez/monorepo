import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  ACTIONS_CLASS,
  DESCRIPTION_CLASS,
  EMPTY_CLASS,
  ICON_CLASS,
  TITLE_CLASS,
} from './styles.ts';

/*
 * What a place shows when it has nothing yet, such as "No messages yet":
 * a centered frame holding an icon, a title, a description and the
 * buttons that fill it. Plain elements: there is no behavior to wrap.
 * Each part is optional but the title.
 */

type PartProps<Tag extends 'div' | 'p'> = Omit<
  ComponentProps<Tag>,
  'className'
> & {
  /** Added last, so it wins over the part's own classes. */
  readonly className?: string;
};

export type EmptyProps = PartProps<'div'>;
export type EmptyIconProps = PartProps<'div'>;
export type EmptyTitleProps = PartProps<'p'>;
export type EmptyDescriptionProps = PartProps<'p'>;
export type EmptyActionsProps = PartProps<'div'>;

/** The centered frame. Whatever holds it gives it its size. */
export function Empty({ className, ...props }: EmptyProps) {
  return (
    <div data-slot="empty" {...props} className={cn(EMPTY_CLASS, className)} />
  );
}

/** An icon in a soft circle. Only drawn: screen readers skip it. */
export function EmptyIcon({ className, ...props }: EmptyIconProps) {
  return (
    <div
      data-slot="empty-icon"
      aria-hidden="true"
      {...props}
      className={cn(ICON_CLASS, className)}
    />
  );
}

/** What is missing: "No messages yet". */
export function EmptyTitle({ className, ...props }: EmptyTitleProps) {
  return (
    <p
      data-slot="empty-title"
      {...props}
      className={cn(TITLE_CLASS, className)}
    />
  );
}

/** What to do about it, in a sentence or two. */
export function EmptyDescription({
  className,
  ...props
}: EmptyDescriptionProps) {
  return (
    <p
      data-slot="empty-description"
      {...props}
      className={cn(DESCRIPTION_CLASS, className)}
    />
  );
}

/** Where its Buttons go, the primary one last. */
export function EmptyActions({ className, ...props }: EmptyActionsProps) {
  return (
    <div
      data-slot="empty-actions"
      {...props}
      className={cn(ACTIONS_CLASS, className)}
    />
  );
}
