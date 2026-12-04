import {
  Field as FieldPrimitive,
  FieldDescription as FieldDescriptionPrimitive,
  FieldError as FieldErrorPrimitive,
  FieldGroup as FieldGroupPrimitive,
  FieldLabel as FieldLabelPrimitive,
  FieldLegend as FieldLegendPrimitive,
  FieldSet as FieldSetPrimitive,
} from '@ui-sdk/react/field';
import { Label as LabelPrimitive } from '@ui-sdk/react/label';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  FIELD_CLASS,
  FIELD_DESCRIPTION_CLASS,
  FIELD_ERROR_CLASS,
  FIELD_GROUP_CLASS,
  FIELD_LABEL_CLASS,
  FIELD_LEGEND_CLASS,
  FIELD_SET_CLASS,
  LABEL_CLASS,
} from './styles.ts';

/*
 * UI SDK's Field and Label, drawn in the tokens. UI SDK does the work:
 * it ties a label, a description and an error to the control by `id`,
 * shows errors once a submit finds the value wrong, and marks every
 * part disabled or invalid. This adds only how each part looks.
 */

/** A UI SDK part's props, with a class name that is only a string. */
type Styled<Props> = Omit<Props, 'className'> & {
  /** Added last, so it wins over the part's own classes. */
  readonly className?: string;
};

export type FieldProps = Styled<ComponentProps<typeof FieldPrimitive>>;
export type FieldLabelProps = Styled<
  ComponentProps<typeof FieldLabelPrimitive>
>;
export type FieldDescriptionProps = Styled<
  ComponentProps<typeof FieldDescriptionPrimitive>
>;
export type FieldErrorProps = Styled<
  ComponentProps<typeof FieldErrorPrimitive>
>;
export type FieldSetProps = Styled<ComponentProps<typeof FieldSetPrimitive>>;
export type FieldLegendProps = Styled<
  ComponentProps<typeof FieldLegendPrimitive>
>;
export type FieldGroupProps = Styled<
  ComponentProps<typeof FieldGroupPrimitive>
>;
export type LabelProps = Styled<ComponentProps<typeof LabelPrimitive>>;

/** A control with its label, description and errors. */
export function Field({ className, ...props }: FieldProps) {
  return <FieldPrimitive {...props} className={cn(FIELD_CLASS, className)} />;
}

/** Names the field's control; a press on it focuses the control. */
export function FieldLabel({ className, ...props }: FieldLabelProps) {
  return (
    <FieldLabelPrimitive
      {...props}
      className={cn(FIELD_LABEL_CLASS, className)}
    />
  );
}

/** Says what the field is for. Screen readers read it with the control. */
export function FieldDescription({
  className,
  ...props
}: FieldDescriptionProps) {
  return (
    <FieldDescriptionPrimitive
      {...props}
      className={cn(FIELD_DESCRIPTION_CLASS, className)}
    />
  );
}

/**
 * Says what is wrong, and shows only while it is. Without children it
 * shows the browser's own message; `match` picks which problem it is for.
 */
export function FieldError({ className, ...props }: FieldErrorProps) {
  return (
    <FieldErrorPrimitive
      {...props}
      className={cn(FIELD_ERROR_CLASS, className)}
    />
  );
}

/** A native fieldset: related fields under one legend, disabled together. */
export function FieldSet({ className, ...props }: FieldSetProps) {
  return (
    <FieldSetPrimitive {...props} className={cn(FIELD_SET_CLASS, className)} />
  );
}

/** Names a field set. Keep it the set's first child. */
export function FieldLegend({ className, ...props }: FieldLegendProps) {
  return (
    <FieldLegendPrimitive
      {...props}
      className={cn(FIELD_LEGEND_CLASS, className)}
    />
  );
}

/** Stacks the fields of a set. */
export function FieldGroup({ className, ...props }: FieldGroupProps) {
  return (
    <FieldGroupPrimitive
      {...props}
      className={cn(FIELD_GROUP_CLASS, className)}
    />
  );
}

/**
 * Names a control outside a Field, by `htmlFor` or by wrapping it, as
 * with a checkbox and its text. A press on it reaches the control.
 */
export function Label({ className, ...props }: LabelProps) {
  return <LabelPrimitive {...props} className={cn(LABEL_CLASS, className)} />;
}
