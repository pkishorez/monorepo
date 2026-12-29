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
import { mergeProps } from '@ui-sdk/react/primitive';
import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import {
  Dimmed,
  answerPress,
  useDimSource,
  useLayer,
} from '../shared/index.ts';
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

export type SelectProps<
  T = string,
  Multiple extends boolean | undefined = false,
> = PrimitiveProps<T, Multiple>;

/**
 * Holds the trigger and the list, which opens beside it and holds the page still, dimmed, while open.
 *
 * `presentation` is ignored.
 */
export function Select<
  T = string,
  Multiple extends boolean | undefined = false,
>(props: SelectProps<T, Multiple>) {
  const layer = useLayer(props);
  const tell = props.onValueChange as
    | ((...change: ReadonlyArray<unknown>) => void)
    | undefined;
  const heard = {
    ...props,
    onValueChange: (...change: ReadonlyArray<unknown>) => {
      feedback('change');
      tell?.(...change);
    },
  } as SelectProps<T, Multiple>;
  const modal = props.modal ?? true;
  return (
    <Dimmed open={layer.open} dims={modal !== false}>
      <Primitive<T, Multiple>
        {...heard}
        modal={modal}
        presentation="popover"
        onOpenChange={layer.onOpenChange}
      />
    </Dimmed>
  );
}

export type SelectLabelProps = Omit<
  ComponentProps<typeof LabelPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the label's own classes. */
  readonly className?: string;
};

/** Names the select; inside a Field, use its `FieldLabel` instead. */
export function SelectLabel({ className, ...props }: SelectLabelProps) {
  return <LabelPrimitive {...props} className={cn(LABEL_CLASS, className)} />;
}

export type SelectTriggerProps = Omit<
  ComponentProps<typeof TriggerPrimitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the trigger's own classes. */
  readonly className?: string;
  /** Usually a `SelectValue`, the chevron drawn after it. */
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
      {...mergeProps({ ref: useDimSource() }, props)}
      onPointerDown={answerPress(props.onPointerDown, () => feedback('press'))}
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
  /** The option's label, the check drawn after it. */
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
