import {
  PopoverContent as ContentPrimitive,
  PopoverDescription as DescriptionPrimitive,
  Popover as Primitive,
  PopoverTitle as TitlePrimitive,
  PopoverTrigger as TriggerPrimitive,
} from '@ui-sdk/react/popover';
import type { PopoverProps as PrimitiveProps } from '@ui-sdk/react/popover';
import { createContext, useContext, useState } from 'react';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { Overlay } from '../../shared/index.ts';
import {
  CONTENT_CLASS,
  DESCRIPTION_CLASS,
  TITLE_CLASS,
  TRIGGER_LIFT_CLASS,
} from './styles.ts';

/*
 * UI SDK's Popover, drawn in the tokens: a small panel about one control,
 * opened beside it. UI SDK does everything a popover does: where it
 * lands, flipping away from the screen's edges, focus going in and coming
 * back, Escape and a press outside. This adds how it looks, and how the
 * page looks behind it.
 *
 * Like Select, it holds the page still while open: modal, with the page
 * inert, not scrolling, and dimmed, all but the trigger, which lifts
 * above the dim, and the panel, which is above everything. So the one
 * thing asked about is the one thing lit. `modal={false}` leaves the page
 * usable and undimmed, for a popover that sits beside work going on.
 * It always opens beside its trigger, on a phone too, for the reason
 * Select gives. The trigger and the close button are left undrawn:
 * render each as a Button.
 */

// Whether the popover dims the page, so its trigger knows to lift.
const Dims = createContext(false);

export type PopoverProps = Omit<PrimitiveProps, 'presentation'>;

/**
 * Holds the trigger and the panel, which opens beside it and holds the
 * page still, dimmed, while open.
 */
export function Popover(props: PopoverProps) {
  // Whether it is open, followed here only to dim the page; UI SDK keeps
  // the state, and an app that controls it passes `open`.
  const [opened, setOpened] = useState(props.defaultOpen ?? false);
  const open = props.open ?? opened;
  const modal = props.modal ?? true;
  // Only a page out of reach is dimmed: `"trap-focus"` leaves it usable.
  const dims = modal === true;
  return (
    <Dims value={dims}>
      <Primitive
        {...props}
        modal={modal}
        presentation="popover"
        onOpenChange={(next, details) => {
          props.onOpenChange?.(next, details);
          // An app may stop the change, and then the dim must not follow it.
          if (!details.canceled) setOpened(next);
        }}
      />
      {dims ? <Overlay open={open} /> : null}
    </Dims>
  );
}

export type PopoverTriggerProps = Omit<
  ComponentProps<typeof TriggerPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the trigger's own classes. */
  readonly className?: string;
};

/**
 * The button that opens the popover, undrawn: render it as a Button.
 * While the popover dims the page, it stays bright above the dim.
 */
export function PopoverTrigger({ className, ...props }: PopoverTriggerProps) {
  const dims = useContext(Dims);
  return (
    <TriggerPrimitive
      {...props}
      className={cn(dims && TRIGGER_LIFT_CLASS, className)}
    />
  );
}

export type PopoverContentProps = Omit<
  ComponentProps<typeof ContentPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the panel's own classes. */
  readonly className?: string;
};

/**
 * The panel, beside its trigger. A touch on it is the panel's alone,
 * never a Gesture Zone's around it.
 */
export function PopoverContent({ className, ...props }: PopoverContentProps) {
  return (
    <ContentPrimitive
      {...props}
      data-zone-gesture="disabled"
      className={cn(CONTENT_CLASS, className)}
    />
  );
}

export type PopoverTitleProps = Omit<
  ComponentProps<typeof TitlePrimitive>,
  'className'
> & {
  /** Added last, so it wins over the title's own classes. */
  readonly className?: string;
};

/** Names the popover, for the eye and for screen readers. */
export function PopoverTitle({ className, ...props }: PopoverTitleProps) {
  return <TitlePrimitive {...props} className={cn(TITLE_CLASS, className)} />;
}

export type PopoverDescriptionProps = Omit<
  ComponentProps<typeof DescriptionPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the description's own classes. */
  readonly className?: string;
};

/** More about the popover, under its title. */
export function PopoverDescription({
  className,
  ...props
}: PopoverDescriptionProps) {
  return (
    <DescriptionPrimitive
      {...props}
      className={cn(DESCRIPTION_CLASS, className)}
    />
  );
}

// Draws nothing of its own: render it as a Button.
export { PopoverClose } from '@ui-sdk/react/popover';
