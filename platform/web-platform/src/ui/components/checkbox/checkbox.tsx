import {
  CheckboxGroup as GroupPrimitive,
  CheckboxIndicator,
  Checkbox as Primitive,
} from '@ui-sdk/react/checkbox';
import { CheckIcon, MinusIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import { answerPress } from '../shared/index.ts';
import { CHECKBOX_CLASS, GROUP_CLASS, INDICATOR_CLASS } from './styles.ts';

export type CheckboxProps = Omit<
  ComponentProps<typeof Primitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the checkbox's own classes. */
  readonly className?: string;
};

/**
 * UI SDK's Checkbox, drawn in the tokens.
 *
 * It draws its own check or dash inside, so it takes no children.
 */
export function Checkbox({ className, ...props }: CheckboxProps) {
  return (
    <Primitive
      {...props}
      onPointerDown={answerPress(props.onPointerDown)}
      onCheckedChange={(checked, details) => {
        feedback('change');
        props.onCheckedChange?.(checked, details);
      }}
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
