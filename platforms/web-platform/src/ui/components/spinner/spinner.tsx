import type { ComponentProps } from 'react';
import { spinnerClass } from './styles.ts';
import type { SpinnerSize } from './styles.ts';

/*
 * A ring that turns, for work under way with no known end. On its own it
 * is a status that screen readers name, "Loading" unless told otherwise.
 * Inside something that already says it is busy, such as a pending
 * button, it takes `aria-hidden` and is only drawn.
 */

export type SpinnerProps = Omit<
  ComponentProps<'span'>,
  'className' | 'children'
> & {
  /** `default` is 16px, `large` 24px. */
  readonly size?: SpinnerSize;
  /** What screen readers hear, in the page's language. Ignored with `aria-hidden`. */
  readonly label?: string;
  /** Added last, so it wins over the spinner's own classes. */
  readonly className?: string;
};

export function Spinner({
  size = 'default',
  label = 'Loading',
  className,
  ...props
}: SpinnerProps) {
  const hidden =
    props['aria-hidden'] === true || props['aria-hidden'] === 'true';
  return (
    <span
      role={hidden ? undefined : 'status'}
      aria-label={hidden ? undefined : label}
      {...props}
      className={spinnerClass(size, className)}
    />
  );
}
