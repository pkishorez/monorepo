import {
  RadioGroup as GroupPrimitive,
  Radio as Primitive,
} from '@ui-sdk/react/radio';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { refuseWhenDisabled } from '../../shared/index.ts';
import { GROUP_CLASS, RADIO_CLASS } from './styles.ts';

/*
 * UI SDK's RadioGroup and Radio, drawn in the tokens. UI SDK does
 * everything a radio group does: one value, one tab stop, arrow keys
 * between the radios, the hidden native radio a form submits, a label
 * that checks it. This adds only how it looks. The radio draws its own
 * dot, so it takes no children.
 */

export type RadioGroupProps<T extends string = string> = Omit<
  ComponentProps<typeof GroupPrimitive<T>>,
  'className'
> & {
  /** Added last, so it wins over the group's own classes. */
  readonly className?: string;
};

/** Radios that share one value. Name it with `aria-label` or `aria-labelledby`. */
export function RadioGroup<T extends string = string>({
  className,
  ...props
}: RadioGroupProps<T>) {
  return (
    <GroupPrimitive<T> {...props} className={cn(GROUP_CLASS, className)} />
  );
}

export type RadioProps = Omit<
  ComponentProps<typeof Primitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the radio's own classes. */
  readonly className?: string;
};

/** One option. Wrap it with its text in a label. */
export function Radio({ className, ...props }: RadioProps) {
  return (
    <Primitive
      {...props}
      onPointerDown={refuseWhenDisabled(props.onPointerDown)}
      className={cn(RADIO_CLASS, className)}
    />
  );
}
