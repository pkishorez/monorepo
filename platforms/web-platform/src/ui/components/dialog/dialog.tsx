import {
  DialogBackdrop as BackdropPrimitive,
  DialogClose as ClosePrimitive,
  DialogContent as ContentPrimitive,
  DialogDescription as DescriptionPrimitive,
  Dialog as Primitive,
  DialogTitle as TitlePrimitive,
  DialogTrigger as TriggerPrimitive,
} from '@ui-sdk/react/dialog';
import type { DialogProps as PrimitiveProps } from '@ui-sdk/react/dialog';
import {
  createDrawerController,
  DrawerBackdrop as SheetBackdropPrimitive,
  DrawerClose as SheetClosePrimitive,
  DrawerContent as SheetContentPrimitive,
  DrawerDescription as SheetDescriptionPrimitive,
  Drawer as SheetPrimitive,
  DrawerTitle as SheetTitlePrimitive,
  DrawerTrigger as SheetTriggerPrimitive,
} from '@ui-sdk/react/drawer';
import type {
  DrawerProps as SheetPrimitiveProps,
  SheetPhysics,
} from '@ui-sdk/react/drawer';
import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ComponentProps, FocusEvent, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  ABOVE_CLASS,
  ACTIONS_CLASS,
  BACKDROP_CLASS,
  BAR_CLASS,
  CONTENT_CLASS,
  DESCRIPTION_CLASS,
  GRIP_CLASS,
  LAYER_CLASS,
  SHEET_BACKDROP_CLASS,
  SHEET_BODY_CLASS,
  SHEET_CLASS,
  TITLE_CLASS,
  TOP_CLASS,
} from './styles.ts';
import { isField, typedIn } from './typing.ts';

/*
 * A side task over the page, to finish or to leave, drawn in the tokens.
 * It is UI SDK's Dialog, which does everything a dialog does: the page
 * inert and still behind it, focus kept inside and given back, Escape, a
 * press outside, and a Close part that waits for its action. This adds
 * how it looks, and one choice: its shape on a phone.
 *
 * `phone="top"` is for a dialog that is typed in: the box hangs from the
 * top of a phone, as tall as what it holds. It opens with no field in
 * focus there, so the whole of it is seen first. While a field has focus
 * it keeps to the top half, which a keyboard never reaches, and scrolls
 * there with that field at its top, so the page behind never moves. How is
 * in `typing.ts`.
 *
 * `phone="drawer"` shows the same dialog as a drawer on a phone: a sheet
 * rising from the bottom, within thumb reach, that a swipe down closes.
 * A drawer is a phone's shape only: everywhere else, and without it, the
 * dialog is a box in the middle of the screen. A phone is a touch screen
 * no wider than 640px. The parts inside are the same either way, so a
 * dialog is written once. The shape is picked as it opens and kept until
 * it has closed, so turning the phone never swaps an open dialog for
 * another and loses what was typed in it.
 *
 * The sheet is UI SDK's Drawer, moved by its pointer driver, not by the
 * browser's scrolling, for two things a sheet must do. Letting go
 * decides: once a swipe has dismissed it, it is leaving, and a finger
 * can't catch it and pull it back. And it is pinned to the bottom of the
 * screen: it can be pulled down, never up off the edge. The empty space
 * over the sheet is the sheet's too: a swipe down there moves it as a
 * swipe on the sheet does, and a tap there is a press outside, which
 * closes it or is refused as one is for the box. A dialog that leaves
 * the page usable, with `modal` other than true, keeps no such space.
 *
 * UI SDK moves the sheet under the finger itself, so the dialog and its
 * dim are off limits to any Gesture Zone around them: a swipe on either
 * never also opens a sidebar. The trigger and the close buttons are left
 * undrawn: render each as a Button.
 */

// Which shape the dialog has now, for its parts to draw the same one.
const Sheet = createContext(false);

// Whether a phone shows the box at its top, clear of the keyboard.
const AtTop = createContext(false);

// What a tap in the space over the sheet does. None where the page there
// stays usable, and so there is no such space.
const PressAbove = createContext<((event: Event) => void) | undefined>(
  undefined,
);

/** What UI SDK counts as a phone, when a popup of its own picks a sheet. */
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
// A server can't tell, so it draws a dialog, which is closed anyway.
const notOnPhone = () => false;

/**
 * Pulled up past its own height, the sheet gives with capped tension and
 * springs back, never more than 20px: UI SDK's rubber band with a 20px
 * reach and a 2/3 slope is `d / (1.5 + d / 20)`. Its surface runs on
 * below it, so no gap opens under it.
 */
const PINNED: Partial<SheetPhysics> = {
  rubberBandDimension: 20,
  rubberBand: 2 / 3,
};

export type DialogProps = Omit<PrimitiveProps, 'presentation'> & {
  /**
   * Its shape on a phone: a `dialog` in the middle of the screen, the
   * default; `top`, the box hung from the top, for one that is typed in,
   * which stays clear of the keyboard; or a `drawer` rising from the bottom that a swipe
   * down closes, for one that is not. On anything larger it is always a
   * dialog.
   */
  readonly phone?: 'dialog' | 'top' | 'drawer';
};

/** Holds the trigger and the dialog, which opens over the page. */
export function Dialog({ phone = 'dialog', ...props }: DialogProps) {
  const wanted =
    useSyncExternalStore(watchPhone, onPhone, notOnPhone) && phone === 'drawer';
  // Whether it is open, followed here only to keep its shape while it is;
  // UI SDK keeps the state, and an app that controls it passes `open`.
  const [opened, setOpened] = useState(props.defaultOpen ?? false);
  const open = props.open ?? opened;
  const [sheet, setSheet] = useState(wanted);
  if (!open && sheet !== wanted) setSheet(wanted);
  // The sheet is closed from the space over it, so it always has a
  // controller: the app's, or one of its own.
  const [own] = useState(() => createDrawerController());
  const controller = props.controller ?? own;

  const onOpenChange: DialogProps['onOpenChange'] = (next, details) => {
    props.onOpenChange?.(next, details);
    if (!details.canceled) setOpened(next);
  };

  if (!sheet) {
    return (
      <Sheet value={false}>
        <AtTop value={phone === 'top'}>
          <Primitive
            {...props}
            presentation="dialog"
            onOpenChange={onOpenChange}
          />
        </AtTop>
      </Sheet>
    );
  }

  const refused =
    props.dismissible === false || props.closeOnOutsidePress === false;
  // A tap there is a press outside: it closes the sheet, or is refused
  // and reported, as UI SDK does for a press outside the box.
  const pressAbove = (event: Event) => {
    const press = {
      reason: 'outside-press',
      event: event as MouseEvent,
    } as const;
    if (refused) props.onDismissAttempt?.(press);
    else controller.close(press);
  };
  return (
    <Sheet value={true}>
      <PressAbove
        value={(props.modal ?? true) === true ? pressAbove : undefined}
      >
        <SheetPrimitive
          {...({ ...props, controller, onOpenChange } as SheetPrimitiveProps)}
          side="bottom"
          driver="pointer"
          physics={PINNED}
        />
      </PressAbove>
    </Sheet>
  );
}

export type DialogTriggerProps = ComponentProps<typeof TriggerPrimitive>;

/** The button that opens the dialog, undrawn: render it as a Button. */
export function DialogTrigger(props: DialogTriggerProps) {
  const Part = useContext(Sheet)
    ? (SheetTriggerPrimitive as typeof TriggerPrimitive)
    : TriggerPrimitive;
  return <Part {...props} />;
}

export type DialogContentProps = Omit<
  ComponentProps<typeof ContentPrimitive>,
  'className' | 'children' | 'inline'
> & {
  /** Added last, so it wins over the dialog's own classes. */
  readonly className?: string;
  /** What the dialog holds, under the bar a sheet has at its top. */
  readonly children?: ReactNode;
  /** Draws the box where it is in the page. A sheet is never inline. */
  readonly inline?: boolean;
};

const KEYBOARD_SLIDE = {
  duration: 250,
  easing: 'cubic-bezier(0.38, 0.7, 0.125, 1)',
} as const;

/**
 * A sheet goes down with the keyboard, not after it. UI SDK lowers a
 * sheet only once the screen says the keyboard has gone, which a phone
 * says when the keyboard has finished hiding, and then slides it for
 * 250ms more: the sheet hangs where the keyboard was. When a field in
 * the sheet loses focus to anything but another field, the keyboard is
 * on its way down, so the sheet drops its keyboard gap at once and
 * slides down beside it. When UI SDK hears of it later, the sheet is
 * already where it would put it, so nothing moves twice.
 */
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

/** The dialog and the dim behind it. */
export function DialogContent({
  className,
  children,
  inline,
  ...props
}: DialogContentProps) {
  const sheet = useContext(Sheet);
  const pressAbove = useContext(PressAbove);
  const atTop = useContext(AtTop);
  // A field in focus as it opens would raise the keyboard over the rest,
  // or on iOS, which allows no keyboard then, only make the box small.
  const rests = useSyncExternalStore(watchTouch, onTouch, notOnPhone) && atTop;
  return (
    <div
      data-slot="dialog-layer"
      data-zone-gesture="disabled"
      className={LAYER_CLASS}
    >
      {sheet ? (
        <>
          <SheetBackdropPrimitive
            data-zone-gesture="disabled"
            className={SHEET_BACKDROP_CLASS}
          />
          <SheetContentPrimitive
            {...(props as ComponentProps<typeof SheetContentPrimitive>)}
            data-zone-gesture="disabled"
            className={cn(SHEET_CLASS, className)}
            onBlur={(event: FocusEvent<HTMLElement>) => {
              lowerWithKeyboard(event);
              props.onBlur?.(event as never);
            }}
          >
            <div
              aria-hidden="true"
              data-slot="dialog-grip"
              className={GRIP_CLASS}
            />
            {pressAbove ? (
              <div
                aria-hidden="true"
                data-above=""
                className={ABOVE_CLASS}
                onClick={(event) => pressAbove(event.nativeEvent)}
              />
            ) : null}
            <div data-slot="dialog-body" className={SHEET_BODY_CLASS}>
              {children}
            </div>
          </SheetContentPrimitive>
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
            {...(rests ? { initialFocus: 'content' as const } : {})}
            {...(atTop ? typedIn : {})}
            data-zone-gesture="disabled"
            className={cn(atTop ? TOP_CLASS : CONTENT_CLASS, className)}
          >
            {children}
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
  const Part = useContext(Sheet)
    ? (SheetTitlePrimitive as typeof TitlePrimitive)
    : TitlePrimitive;
  return <Part {...props} className={cn(TITLE_CLASS, className)} />;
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
  const Part = useContext(Sheet)
    ? (SheetDescriptionPrimitive as typeof DescriptionPrimitive)
    : DescriptionPrimitive;
  return <Part {...props} className={cn(DESCRIPTION_CLASS, className)} />;
}

export type DialogBarProps = Omit<ComponentProps<'div'>, 'className'> & {
  /** Added last, so it wins over the bar's own classes. */
  readonly className?: string;
};

/**
 * For a dialog that is typed in: its title, and beside it the button that
 * ends it, in place of `DialogActions`. It holds at the top as the rest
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
  const Part = useContext(Sheet)
    ? (SheetClosePrimitive as typeof ClosePrimitive)
    : ClosePrimitive;
  return <Part {...props} />;
}
