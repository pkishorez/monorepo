import { Button as Primitive } from '@ui-sdk/react/button';
import type { ComponentProps, ReactNode } from 'react';
import { refuseWhenDisabled } from '../../shared/index.ts';
import { Spinner } from '../spinner/index.ts';
import { CONTENT_CLASS, SPINNER_CLASS, buttonClass } from './styles.ts';
import type { ButtonSize, ButtonVariant } from './styles.ts';

/*
 * UI SDK's Button, drawn in the tokens. UI SDK does everything a button
 * does: pending while the Promise its `onClick` returns runs, focusable
 * when disabled, a link through `render`, announced to screen readers.
 * This adds only how it looks.
 */

export type ButtonProps = Omit<
  ComponentProps<typeof Primitive>,
  'className' | 'children'
> & {
  /** How much the action weighs. `primary`, the default, at most once in a region. */
  readonly variant?: ButtonVariant;
  /** `icon` for a button holding only an icon, with an `aria-label`. */
  readonly size?: ButtonSize;
  /** Added last, so it wins over the button's own classes. */
  readonly className?: string;
  readonly children?: ReactNode;
};

export function Button({
  variant = 'primary',
  size = 'default',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <Primitive
      {...props}
      onPointerDown={refuseWhenDisabled(props.onPointerDown)}
      className={buttonClass(variant, size, className)}
    >
      <span className={CONTENT_CLASS}>{children}</span>
      <Spinner aria-hidden="true" className={SPINNER_CLASS} />
    </Primitive>
  );
}
