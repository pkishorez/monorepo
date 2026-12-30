import { Button as Primitive } from '@ui-sdk/react/button';
import type { ComponentProps, ReactNode } from 'react';
import { feedback } from '../../foundations/index.ts';
import type { TouchHaptic } from '../../foundations/index.ts';
import { answerPress } from '../shared/index.ts';
import { Roll } from '../roll/index.ts';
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

export type ButtonProps = Omit<
  ComponentProps<typeof Primitive>,
  'className' | 'children'
> & {
  /**
   * How much the action weighs.
   *
   * `primary`, the default, at most once in a region.
   */
  readonly variant?: ButtonVariant;
  /**
   * `default`, `sm` or `xs` for a label; `icon` or `icon-sm` for an icon
   * alone, with an `aria-label`; `title` for a `ButtonTitle` in a bar.
   */
  readonly size?: ButtonSize;
  /**
   * `start` or `end` sets a `ghost` or `quiet` button's label on the content's edge.
   *
   * It pulls the button out by its own padding. Never a negative margin
   * of the app's own.
   */
  readonly flush?: ButtonFlush;
  /**
   * How its tap feels: `firm` by default, `light` for a secondary one, such
   * as dismissing, and `none` when the app plays a haptic of its own.
   */
  readonly haptic?: TouchHaptic;
  /**
   * Every label it may show, when its words change, such as "Check again" and "Checking…".
   *
   * It is as wide as the widest from the start, so nothing around it moves.
   */
  readonly labels?: ReadonlyArray<string>;
  /**
   * For placing it only: margin, flex or grid placement, a width in a layout.
   *
   * Never size, padding, type, color or radius: those are a variant or a
   * size. Added last.
   */
  readonly className?: string;
  readonly children?: ReactNode;
};

/**
 * UI SDK's Button, drawn in the tokens.
 *
 * It is pending while the Promise its `onClick` returns runs, focusable
 * when disabled, and a link through `render`. When its words change, they
 * roll up into the next.
 */
export function Button({
  variant = 'primary',
  size = 'default',
  flush,
  haptic,
  labels,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <Primitive
      {...props}
      onPointerDown={answerPress(props.onPointerDown, () =>
        feedback('press', haptic),
      )}
      className={buttonClass(variant, size, className, flush)}
    >
      <span className={CONTENT_CLASS}>
        {typeof children === 'string' ? (
          <Roll
            says={children}
            {...(labels === undefined ? {} : { room: labels })}
            className="justify-items-center"
          />
        ) : (
          children
        )}
      </span>
      <Spinner aria-hidden="true" className={SPINNER_CLASS} />
    </Primitive>
  );
}

/**
 * What a `size="title"` button holds: a name, an icon after it, a subtitle under it.
 *
 * It is set as a screen's bar sets its own title. A long name is cut
 * short before the icon.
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
