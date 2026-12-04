import {
  CheckboxGroup as GroupPrimitive,
  CheckboxIndicator,
  Checkbox as Primitive,
} from '@ui-sdk/react/checkbox';
import { CheckIcon, MinusIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { refuseWhenDisabled } from '../../shared/index.ts';
import { CHECKBOX_CLASS, GROUP_CLASS, INDICATOR_CLASS } from './styles.ts';

/*
 * UI SDK's Checkbox and CheckboxGroup, drawn in the tokens. UI SDK does
 * everything a checkbox does: checked, unchecked and indeterminate, the
 * hidden native input a form submits, a label that toggles it, a parent
 * that checks a whole group. This adds only how it looks. The check and
 * the dash are drawn inside, so a checkbox takes no children.
 */

export type CheckboxProps = Omit<
  ComponentProps<typeof Primitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the checkbox's own classes. */
  readonly className?: string;
};

export function Checkbox({ className, ...props }: CheckboxProps) {
  return (
    <Primitive
      {...props}
      onPointerDown={refuseWhenDisabled(props.onPointerDown)}
      className={cn(CHECKBOX_CLASS, className)}
    >
      <CheckboxIndicator className={INDICATOR_CLASS}>
        {(state) =>
          state.indeterminate ? (
            <MinusIcon aria-hidden="true" strokeWidth={3} />
          ) : (
            <CheckIcon aria-hidden="true" strokeWidth={3} />
          )
        }
      </CheckboxIndicator>
    </Primitive>
  );
}

export type CheckboxGroupProps<T extends string = string> = Omit<
  ComponentProps<typeof GroupPrimitive<T>>,
  'className'
> & {
  /** Added last, so it wins over the group's own classes. */
  readonly className?: string;
};

/** Checkboxes that share a name and one list of checked values. */
export function CheckboxGroup<T extends string = string>({
  className,
  ...props
}: CheckboxGroupProps<T>) {
  return (
    <GroupPrimitive<T> {...props} className={cn(GROUP_CLASS, className)} />
  );
}
