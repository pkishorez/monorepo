import type { ComponentProps } from 'react';
import { badgeClass } from './styles.ts';
import type { BadgeVariant } from './styles.ts';

/*
 * A short label on something, such as "Beta" or "Failed": a word or two
 * in a pill. Plain text in a span, with nothing to wrap: it is read, not
 * pressed. A badge that should do something is a Button.
 */

export type BadgeProps = Omit<ComponentProps<'span'>, 'className'> & {
  /** How much it stands out. `secondary`, the default, is quiet. */
  readonly variant?: BadgeVariant;
  /** Added last, so it wins over the badge's own classes. */
  readonly className?: string;
};

export function Badge({
  variant = 'secondary',
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      data-slot="badge"
      data-variant={variant}
      {...props}
      className={badgeClass(variant, className)}
    />
  );
}
