import {
  SelectContent as ContentPrimitive,
  SelectGroupLabel as GroupLabelPrimitive,
  SelectItemIndicator as IndicatorPrimitive,
  SelectItem as ItemPrimitive,
  SelectLabel as LabelPrimitive,
  Select as Primitive,
  SelectSeparator as SeparatorPrimitive,
  SelectTrigger as TriggerPrimitive,
  SelectValue as ValuePrimitive,
} from '@ui-sdk/react/select';
import type { SelectProps as PrimitiveProps } from '@ui-sdk/react/select';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { Overlay, refuseWhenDisabled } from '../../shared/index.ts';
import {
  CHEVRON_CLASS,
  CONTENT_CLASS,
  GROUP_LABEL_CLASS,
  INDICATOR_CLASS,
  ITEM_CLASS,
  LABEL_CLASS,
  SEPARATOR_CLASS,
  TRIGGER_CLASS,
  VALUE_CLASS,
} from './styles.ts';

/*
 * UI SDK's Select, drawn in the tokens: a box that shows the value and a
 * list that picks it. UI SDK does everything a select does: the keys,
 * typing to find an option, and the value a form submits. This adds how
 * it looks, the chevron on the trigger and the check on the chosen
 * option. The list always opens beside the trigger, on a phone too: UI
 * SDK's sheet is slow to open, lifts off the bottom edge when dragged,
 * and blocks the page while it leaves, so it is turned off until that
 * is fixed.
 *
 * While the list is open the page holds still: it is modal, so UI SDK
 * stops the page scrolling, keeping room for the scrollbar so nothing
 * shifts, and makes the rest of the page inert, out of reach of the
 * keyboard and screen readers, as a native select's picker is. Escape or
 * a press outside closes it, and focus goes back to the box. The list
 * already opens above or below the box, wherever it fits, so the page
 * never needs to move. The page is dimmed too, all but the box, which
 * lifts above the dim, and the list, which is above everything: see the
 * layers in the foundations. `modal={false}` lets the page scroll, and
 * leaves it undimmed.
 */

export type SelectProps<
  T = string,
  Multiple extends boolean | undefined = false,
> = PrimitiveProps<T, Multiple>;

/**
 * Holds the trigger and the list, which opens beside it and holds the
 * page still, dimmed, while open. `presentation` is ignored.
 */
export function Select<
  T = string,
  Multiple extends boolean | undefined = false,
>(props: SelectProps<T, Multiple>) {
  // Whether it is open, followed here only to dim the page; UI SDK keeps
  // the state, and an app that controls it passes `open`.
  const [opened, setOpened] = useState(props.defaultOpen ?? false);
  const open = props.open ?? opened;
  const modal = props.modal ?? true;
  return (
    <>
      <Primitive<T, Multiple>
        {...props}
        modal={modal}
        presentation="popover"
        onOpenChange={(next, details) => {
          setOpened(next);
          props.onOpenChange?.(next, details);
        }}
      />
      {modal === false ? null : <Overlay open={open} />}
    </>
  );
}

export type SelectLabelProps = Omit<
  ComponentProps<typeof LabelPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the label's own classes. */
  readonly className?: string;
};

/** Names the select. Inside a Field, use its `FieldLabel` instead. */
export function SelectLabel({ className, ...props }: SelectLabelProps) {
  return <LabelPrimitive {...props} className={cn(LABEL_CLASS, className)} />;
}

export type SelectTriggerProps = Omit<
  ComponentProps<typeof TriggerPrimitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the trigger's own classes. */
  readonly className?: string;
  /** Usually a `SelectValue`. The chevron is drawn after it. */
  readonly children?: ReactNode;
};

/** The box that shows the value and opens the list. */
export function SelectTrigger({
  className,
  children,
  ...props
}: SelectTriggerProps) {
  return (
    <TriggerPrimitive
      {...props}
      onPointerDown={refuseWhenDisabled(props.onPointerDown)}
      className={cn(TRIGGER_CLASS, className)}
    >
      {children}
      <ChevronDownIcon aria-hidden="true" className={CHEVRON_CLASS} />
    </TriggerPrimitive>
  );
}

export type SelectValueProps = Omit<
  ComponentProps<typeof ValuePrimitive>,
  'className'
> & {
  /** Added last, so it wins over the value's own classes. */
  readonly className?: string;
};

/** The chosen option's label, or the placeholder while there is none. */
export function SelectValue({ className, ...props }: SelectValueProps) {
  return <ValuePrimitive {...props} className={cn(VALUE_CLASS, className)} />;
}

export type SelectContentProps = Omit<
  ComponentProps<typeof ContentPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the list's own classes. */
  readonly className?: string;
};

/** The list of options, beside the trigger. */
export function SelectContent({ className, ...props }: SelectContentProps) {
  return (
    <ContentPrimitive {...props} className={cn(CONTENT_CLASS, className)} />
  );
}

export type SelectItemProps<T = string> = Omit<
  ComponentProps<typeof ItemPrimitive<T>>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the option's own classes. */
  readonly className?: string;
  /** The option's label. The check is drawn after it. */
  readonly children?: ReactNode;
};

/** An option, checked while it is chosen. */
export function SelectItem<T = string>({
  className,
  children,
  ...props
}: SelectItemProps<T>) {
  return (
    <ItemPrimitive<T> {...props} className={cn(ITEM_CLASS, className)}>
      {children}
      <IndicatorPrimitive className={INDICATOR_CLASS}>
        <CheckIcon aria-hidden="true" />
      </IndicatorPrimitive>
    </ItemPrimitive>
  );
}

export { SelectGroup } from '@ui-sdk/react/select';

export type SelectGroupLabelProps = Omit<
  ComponentProps<typeof GroupLabelPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the label's own classes. */
  readonly className?: string;
};

/** The name over a `SelectGroup`'s options. */
export function SelectGroupLabel({
  className,
  ...props
}: SelectGroupLabelProps) {
  return (
    <GroupLabelPrimitive
      {...props}
      className={cn(GROUP_LABEL_CLASS, className)}
    />
  );
}

export type SelectSeparatorProps = Omit<
  ComponentProps<typeof SeparatorPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the line's own classes. */
  readonly className?: string;
};

/** A line between options or groups. */
export function SelectSeparator({ className, ...props }: SelectSeparatorProps) {
  return (
    <SeparatorPrimitive {...props} className={cn(SEPARATOR_CLASS, className)} />
  );
}
