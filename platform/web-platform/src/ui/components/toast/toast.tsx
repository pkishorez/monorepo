import {
  toast as shared,
  Toast as ToastPrimitive,
  ToastAction as ToastActionPrimitive,
  ToastClose as ToastClosePrimitive,
  ToastDescription as ToastDescriptionPrimitive,
  ToastRegion as ToastRegionPrimitive,
  ToastTitle as ToastTitlePrimitive,
} from '@ui-sdk/react/toast';
import type { ToastType } from '@ui-sdk/react/toast';
import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { ComponentProps, JSXElementConstructor, ReactNode } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import type { Moment } from '../../foundations/index.ts';
import { Button } from '../button/index.ts';
import { Spinner } from '../spinner/index.ts';
import {
  DESCRIPTION_CLASS,
  ERROR_ICON_CLASS,
  SUCCESS_ICON_CLASS,
  WARNING_ICON_CLASS,
  ICON_CLASS,
  REGION_CLASS,
  TEXT_CLASS,
  TITLE_CLASS,
  TOAST_CLASS,
} from './styles.ts';

type ClassName = {
  /** Added last, so it wins over the part's own classes. */
  readonly className?: string;
};

type Styled<Part extends JSXElementConstructor<any>> = Omit<
  ComponentProps<Part>,
  'className'
> &
  ClassName;

export type ToastRegionProps = Styled<typeof ToastRegionPrimitive>;
export type ToastProps = Styled<typeof ToastPrimitive>;
export type ToastTitleProps = Styled<typeof ToastTitlePrimitive>;
export type ToastDescriptionProps = Styled<typeof ToastDescriptionPrimitive>;
/** Drawn as a Button, so it takes no `render`. */
export type ToastActionProps = Omit<
  Styled<typeof ToastActionPrimitive>,
  'render'
>;
export type ToastCloseProps = Omit<
  ComponentProps<typeof ToastClosePrimitive>,
  'className' | 'children' | 'render'
> &
  ClassName & {
    /**
     * A label, such as "Dismiss".
     *
     * Without one it is an × named by `aria-label`, "Close" by default.
     */
    readonly children?: ReactNode;
  };

/**
 * Where toasts show: the bottom of a phone, the bottom right where there is room.
 *
 * UI SDK swipes a toast itself, so the region is marked as off limits to any
 * Gesture Zone around it: a swipe on a toast is the toast's alone, and never
 * also opens a sidebar or pulls to refresh.
 */
export function ToastRegion({ className, ...props }: ToastRegionProps) {
  return (
    <ToastRegionPrimitive
      side="bottom"
      align="end"
      data-zone-gesture="disabled"
      {...props}
      className={cn(REGION_CLASS, className)}
    />
  );
}

/** One toast, inside a region's children function. */
export function Toast({ className, ...props }: ToastProps) {
  return <ToastPrimitive {...props} className={cn(TOAST_CLASS, className)} />;
}

/** The toast's title; its own text when empty. */
export function ToastTitle({ className, ...props }: ToastTitleProps) {
  return (
    <ToastTitlePrimitive {...props} className={cn(TITLE_CLASS, className)} />
  );
}

/** The toast's description; its own text when empty. */
export function ToastDescription({
  className,
  ...props
}: ToastDescriptionProps) {
  return (
    <ToastDescriptionPrimitive
      {...props}
      className={cn(DESCRIPTION_CLASS, className)}
    />
  );
}

/**
 * The toast's action, such as Undo, as a secondary Button, or a link drawn as one when the action has an `href`.
 *
 * Nothing when it has no action.
 */
export function ToastAction(props: ToastActionProps) {
  return (
    <ToastActionPrimitive
      {...props}
      render={(part) =>
        part['href'] === undefined ? (
          <Button variant="secondary" {...part} />
        ) : (
          <Button variant="secondary" {...part} render={<a />} />
        )
      }
    />
  );
}

/** Closes the toast: an × by default, 44px under a thumb, or a labeled button. */
export function ToastClose({
  children,
  'aria-label': label = 'Close',
  ...props
}: ToastCloseProps) {
  const labeled = children != null;
  return (
    <ToastClosePrimitive
      aria-label={labeled ? undefined : label}
      {...props}
      render={
        <Button
          haptic="light"
          variant={labeled ? 'secondary' : 'ghost'}
          size={labeled ? 'default' : 'icon'}
        />
      }
    >
      {labeled ? children : <XIcon aria-hidden="true" />}
    </ToastClosePrimitive>
  );
}

const ICONS: Partial<Record<ToastType, ReactNode>> = {
  success: (
    <CircleCheckIcon
      aria-hidden="true"
      className={cn(ICON_CLASS, SUCCESS_ICON_CLASS)}
    />
  ),
  info: <InfoIcon aria-hidden="true" className={ICON_CLASS} />,
  warning: (
    <TriangleAlertIcon
      aria-hidden="true"
      className={cn(ICON_CLASS, WARNING_ICON_CLASS)}
    />
  ),
  error: (
    <CircleAlertIcon
      aria-hidden="true"
      className={cn(ICON_CLASS, ERROR_ICON_CLASS)}
    />
  ),
  loading: <Spinner aria-hidden="true" />,
};

const SAID_AS: Partial<Record<ToastType, Moment>> = {
  success: 'done',
  warning: 'ask',
  error: 'fail',
};

function useAnnounced(toaster: NonNullable<ToastRegionProps['toaster']>) {
  const said = useRef(new Map<string, ToastType | undefined>());
  useEffect(() => {
    const announce = () => {
      const before = said.current;
      said.current = new Map();
      for (const { id, type } of toaster.toasts().toReversed()) {
        said.current.set(id, type);
        const isTold = before.has(id) && before.get(id) === type;
        if (isTold || type === 'loading') continue;
        feedback(type === undefined ? 'notice' : (SAID_AS[type] ?? 'notice'));
      }
    };
    announce();
    return toaster.subscribe(announce);
  }, [toaster]);
}

export type ToasterProps = Omit<ToastRegionProps, 'children'> & {
  /** What screen readers call each toast's × button, in the page's language. */
  readonly closeLabel?: string;
};

/**
 * The region an app mounts once, near its root.
 *
 * It draws every toast the same way: the icon of its type, its title and
 * description, its action, and its cancel button, or an × when it has none and
 * can be dismissed.
 */
export function Toaster({
  closeLabel = 'Close',
  toaster = shared,
  ...props
}: ToasterProps) {
  useAnnounced(toaster);
  return (
    <ToastRegion toaster={toaster} {...props}>
      {(item) => (
        <Toast>
          {item.type && ICONS[item.type]}
          <div className={TEXT_CLASS}>
            <ToastTitle />
            <ToastDescription />
          </div>
          <ToastAction />
          {item.cancel ? (
            <ToastClose action={item.cancel.onCancel ?? (() => undefined)}>
              {item.cancel.label}
            </ToastClose>
          ) : null}
          {item.dismissible === false || item.cancel ? null : (
            <ToastClose aria-label={closeLabel} />
          )}
        </Toast>
      )}
    </ToastRegion>
  );
}
