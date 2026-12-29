import {
  RadioGroup as GroupPrimitive,
  Radio as Primitive,
} from '@ui-sdk/react/radio';
import type { ComponentProps } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import { answerPress } from '../shared/index.ts';
import { GROUP_CLASS, RADIO_CLASS } from './styles.ts';

export type RadioGroupProps<T extends string = string> = Omit<
  ComponentProps<typeof GroupPrimitive<T>>,
  'className'
> & {
  /** Added last, so it wins over the group's own classes. */
  readonly className?: string;
};

/**
 * Radios that share one value.
 *
 * Name it with `aria-label` or `aria-labelledby`.
 */
export function RadioGroup<T extends string = string>({
  className,
  ...props
}: RadioGroupProps<T>) {
  return (
    <GroupPrimitive<T>
      {...props}
      onValueChange={(value, details) => {
        feedback('change');
        props.onValueChange?.(value, details);
      }}
      className={cn(GROUP_CLASS, className)}
    />
  );
}

export type RadioProps = Omit<
  ComponentProps<typeof Primitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the radio's own classes. */
  readonly className?: string;
};

/**
 * One option.
 *
 * Wrap it with its text in a label.
 */
export function Radio({ className, ...props }: RadioProps) {
  return (
    <Primitive
      {...props}
      onPointerDown={answerPress(props.onPointerDown)}
      className={cn(RADIO_CLASS, className)}
    />
  );
}
