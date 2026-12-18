import { motion, useMotionValue } from 'motion/react';
import {
  createDialogController,
  DialogBackdrop as BackdropPrimitive,
  DialogClose as ClosePrimitive,
  DialogContent as ContentPrimitive,
  DialogDescription as DescriptionPrimitive,
  Dialog as Primitive,
  DialogTitle as TitlePrimitive,
  DialogTrigger as TriggerPrimitive,
} from '@ui-sdk/react/dialog';
import type { DialogProps as PrimitiveProps } from '@ui-sdk/react/dialog';
import { XIcon } from 'lucide-react';
import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ComponentProps, FocusEvent, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { Button } from '../button/index.ts';
import {
  ACTIONS_CLASS,
  BACKDROP_CLASS,
  BAR_CLASS,
  CLOSE_CLASS,
  CLOSE_ROW_CLASS,
  CONTENT_CLASS,
  DESCRIPTION_CLASS,
  LAYER_CLASS,
  SHEET_BACKDROP_CLASS,
  SHEET_BODY_CLASS,
  SHEET_CONTENT_CLASS,
  SHEET_DIM_CLASS,
  TITLE_CLASS,
  TOP_CLASS,
} from './styles.ts';
import { SheetBody } from './sheet.tsx';
import { isField, typedIn } from './typing.ts';

const SwipeAway = createContext<(() => boolean) | undefined>(undefined);

const AtTop = createContext(false);

const Dismissible = createContext(true);

const PHONE = '(max-width: 640px) and (pointer: coarse)';

const TOUCH = '(pointer: coarse)';

const watchOf = (media: string) => (onChange: () => void) => {
  const query = window.matchMedia(media);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const watchPhone = watchOf(PHONE);
const onPhone = () => window.matchMedia(PHONE).matches;
const watchTouch = watchOf(TOUCH);
const onTouch = () => window.matchMedia(TOUCH).matches;
const onServer = () => false;

export type DialogProps = Omit<PrimitiveProps, 'presentation'> & {
  /**
   * Its shape on a phone; on anything larger it is always a dialog.
   *
   * `dialog`, the default, is a box in the middle of the screen. `top`
   * hangs the box from the top, clear of the keyboard, for one that is
   * typed in. `drawer` rises from the bottom and a swipe down closes it,
   * for one that is not.
   */
  readonly phone?: 'dialog' | 'top' | 'drawer';
};

/**
 * A side task over the page, to finish or to leave: UI SDK's Dialog, drawn in the tokens.
 *
 * It holds the trigger and the dialog. The trigger and the close buttons
 * are left undrawn: render each as a Button.
 */
export function Dialog({ phone = 'dialog', ...props }: DialogProps) {
  const wanted =
    useSyncExternalStore(watchPhone, onPhone, onServer) && phone === 'drawer';
  const [opened, setOpened] = useState(props.defaultOpen ?? false);
  const open = props.open ?? opened;
  const [sheet, setSheet] = useState(wanted);
  if (!open && sheet !== wanted) setSheet(wanted);
  const [own] = useState(() => createDialogController());
  const controller = props.controller ?? own;

  const onOpenChange: DialogProps['onOpenChange'] = (next, details) => {
    props.onOpenChange?.(next, details);
    if (!details.canceled) setOpened(next);
  };

  const swipeAway = () => {
    if (props.dismissible === false) {
      props.onDismissAttempt?.({
        reason: 'swipe',
        event: new Event('swipe'),
      } as Parameters<NonNullable<DialogProps['onDismissAttempt']>>[0]);
      return false;
    }
    return controller.close({ reason: 'swipe' });
  };

  return (
    <SwipeAway value={sheet ? swipeAway : undefined}>
      <AtTop value={!sheet && phone === 'top'}>
        <Dismissible value={props.dismissible !== false}>
          <Primitive
            {...props}
            controller={controller}
            presentation="dialog"
            onOpenChange={onOpenChange}
          />
        </Dismissible>
      </AtTop>
    </SwipeAway>
  );
}

export type DialogTriggerProps = ComponentProps<typeof TriggerPrimitive>;

/** The button that opens the dialog, undrawn: render it as a Button. */
export function DialogTrigger(props: DialogTriggerProps) {
  return <TriggerPrimitive {...props} />;
}

export type DialogContentProps = Omit<
  ComponentProps<typeof ContentPrimitive>,
  'className' | 'children' | 'inline'
> & {
  /** Added last, so it wins over the dialog's own classes. */
  readonly className?: string;
  /** What the dialog holds, under the bar a sheet has at its top. */
  readonly children?: ReactNode;
  /** Draws the box where it is in the page, a sheet never. */
  readonly inline?: boolean;
};

const KEYBOARD_SLIDE = {
  duration: 250,
  easing: 'cubic-bezier(0.38, 0.7, 0.125, 1)',
} as const;

const lowerWithKeyboard = (event: FocusEvent<HTMLElement>) => {
  if (!isField(event.target) || isField(event.relatedTarget)) return;
  const sheet = event.currentTarget;
  const host = sheet.closest<HTMLElement>('[style*="--keyboard-inset"]');
  const inset = host?.style.getPropertyValue('--keyboard-inset') ?? '';
  if (host === null || host === undefined || inset === '' || inset === '0px')
    return;
  const from = sheet.getBoundingClientRect().top;
  host.style.setProperty('--keyboard-inset', '0px');
  host.removeAttribute('data-keyboard');
  const shift = from - sheet.getBoundingClientRect().top;
  if (
    Math.abs(shift) < 1 ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  host.animate({ translate: [`0 ${shift}px`, '0 0'] }, KEYBOARD_SLIDE);
};

function Close() {
  if (!useContext(Dismissible)) return null;
  return (
    <div data-slot="dialog-close-row" className={CLOSE_ROW_CLASS}>
      <ClosePrimitive
        render={<Button variant="ghost" size="icon" flush="end" />}
        aria-label="Close"
        className={CLOSE_CLASS}
      >
        <XIcon aria-hidden />
      </ClosePrimitive>
    </div>
  );
}

/**
 * The dialog and the dim behind it.
 *
 * Its × is drawn at the top right, beside the title, unless the dialog
 * can't be dismissed. Never draw another.
 */
export function DialogContent({
  className,
  children,
  inline,
  ...props
}: DialogContentProps) {
  const swipeAway = useContext(SwipeAway);
  const atTop = useContext(AtTop);
  const shown = useMotionValue(1);
  const opensWithNoFieldInFocus =
    useSyncExternalStore(watchTouch, onTouch, onServer) &&
    (atTop || swipeAway !== undefined);
  return (
    <div
      data-slot="dialog-layer"
      data-zone-gesture="disabled"
      className={LAYER_CLASS}
    >
      {swipeAway ? (
        <>
          <BackdropPrimitive
            data-zone-gesture="disabled"
            className={SHEET_BACKDROP_CLASS}
          >
            <motion.div
              className={SHEET_DIM_CLASS}
              style={{ opacity: shown }}
            />
          </BackdropPrimitive>
          <ContentPrimitive
            {...props}
            {...(opensWithNoFieldInFocus
              ? { initialFocus: 'content' as const }
              : {})}
            data-drawer=""
            data-zone-gesture="disabled"
            className={SHEET_CONTENT_CLASS}
            onBlur={(event: FocusEvent<HTMLElement>) => {
              lowerWithKeyboard(event);
              props.onBlur?.(event as never);
            }}
          >
            <SheetBody
              className={className}
              shown={shown}
              onSwipeAway={swipeAway}
            >
              <div data-slot="dialog-body" className={SHEET_BODY_CLASS}>
                {children}
                <Close />
              </div>
            </SheetBody>
          </ContentPrimitive>
        </>
      ) : (
        <>
          <BackdropPrimitive
            data-zone-gesture="disabled"
            className={BACKDROP_CLASS}
          />
          <ContentPrimitive
            {...props}
            {...(inline === undefined ? {} : { inline })}
            {...(opensWithNoFieldInFocus
              ? { initialFocus: 'content' as const }
              : {})}
            {...(atTop ? typedIn : {})}
            data-zone-gesture="disabled"
            className={cn(atTop ? TOP_CLASS : CONTENT_CLASS, className)}
          >
            {children}
            <Close />
          </ContentPrimitive>
        </>
      )}
    </div>
  );
}

export type DialogTitleProps = Omit<
  ComponentProps<typeof TitlePrimitive>,
  'className'
> & {
  /** Added last, so it wins over the title's own classes. */
  readonly className?: string;
};

/** Names the dialog, for the eye and for screen readers. */
export function DialogTitle({ className, ...props }: DialogTitleProps) {
  return <TitlePrimitive {...props} className={cn(TITLE_CLASS, className)} />;
}

export type DialogDescriptionProps = Omit<
  ComponentProps<typeof DescriptionPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the description's own classes. */
  readonly className?: string;
};

/** More about the dialog, under its title. */
export function DialogDescription({
  className,
  ...props
}: DialogDescriptionProps) {
  return (
    <DescriptionPrimitive
      {...props}
      className={cn(DESCRIPTION_CLASS, className)}
    />
  );
}

export type DialogBarProps = Omit<ComponentProps<'div'>, 'className'> & {
  /** Added last, so it wins over the bar's own classes. */
  readonly className?: string;
};

/**
 * For a dialog that is typed in: its title and the button that ends it.
 *
 * It takes the place of `DialogActions`, and holds at the top as the rest
 * scrolls, where no keyboard covers it.
 */
export function DialogBar({ className, ...props }: DialogBarProps) {
  return (
    <div
      data-slot="dialog-bar"
      {...props}
      className={cn(BAR_CLASS, className)}
    />
  );
}

export type DialogActionsProps = Omit<ComponentProps<'div'>, 'className'> & {
  /** Added last, so it wins over the row's own classes. */
  readonly className?: string;
};

/**
 * The buttons that end the dialog: stacked on a narrow screen, the
 * primary one last, nearest the thumb; in a row at the end where there
 * is room.
 */
export function DialogActions({ className, ...props }: DialogActionsProps) {
  return (
    <div
      data-slot="dialog-actions"
      {...props}
      className={cn(ACTIONS_CLASS, className)}
    />
  );
}

export type DialogCloseProps = ComponentProps<typeof ClosePrimitive>;

/** A button that closes the dialog, undrawn: render it as a Button. */
export function DialogClose(props: DialogCloseProps) {
  return <ClosePrimitive {...props} />;
}
