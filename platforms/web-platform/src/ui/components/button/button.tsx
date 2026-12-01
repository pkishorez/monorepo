import { Button as Primitive } from '@ui-sdk/react/button';
import type { ComponentProps, ReactNode } from 'react';
import { refuseWhenDisabled } from '../../shared/index.ts';
import { Spinner } from '../spinner/index.ts';
import {
  CONTENT_CLASS,
  SPINNER_CLASS,
  SUBTITLE_CLASS,
  TITLE_LINE_CLASS,
  TITLE_TEXT_CLASS,
  buttonClass,
} from './styles.ts';
import type { ButtonFlush, ButtonSize, ButtonVariant } from './styles.ts';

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
  /**
   * `default`, `sm` or `xs` for a label; `icon` or `icon-sm` for an icon
   * alone, with an `aria-label`; `title` for a `ButtonTitle` in a bar.
   */
  readonly size?: ButtonSize;
  /**
   * `start` or `end`: pulls a `ghost` or `quiet` button out by its own
   * padding, so its label or icon sits on the content's edge, like the
   * text around it. Never a negative margin of the app's own.
   */
  readonly flush?: ButtonFlush;
  /**
   * For placing it only: margin, flex or grid placement, a width in a
   * layout. Never size, padding, type, color or radius: those are a
   * variant or a size. Added last.
   */
  readonly className?: string;
  readonly children?: ReactNode;
};

export function Button({
  variant = 'primary',
  size = 'default',
  flush,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <Primitive
      {...props}
      onPointerDown={refuseWhenDisabled(props.onPointerDown)}
      className={buttonClass(variant, size, className, flush)}
    >
      <span className={CONTENT_CLASS}>{children}</span>
      <Spinner aria-hidden="true" className={SPINNER_CLASS} />
    </Primitive>
  );
}

/**
 * What a `size="title"` button holds: a name in `text-bar`, an icon after
 * it such as a chevron, and a subtitle under it, as a screen's bar sets
 * its own title. A long name is cut short before the icon.
 */
export function ButtonTitle({
  subtitle,
  icon,
  children,
}: {
  readonly subtitle?: ReactNode;
  /** After the name: a chevron that says it opens a list. */
  readonly icon?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <>
      <span className={TITLE_LINE_CLASS}>
        <span className={TITLE_TEXT_CLASS}>{children}</span>
        {icon}
      </span>
      {subtitle !== undefined && subtitle !== null && (
        <small className={SUBTITLE_CLASS}>{subtitle}</small>
      )}
    </>
  );
}
