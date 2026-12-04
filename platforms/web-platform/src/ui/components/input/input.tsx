import {
  InputClear as InputClearPrimitive,
  InputGroup as InputGroupPrimitive,
  Input as InputPrimitive,
} from '@ui-sdk/react/input';
import { Textarea as TextareaPrimitive } from '@ui-sdk/react/textarea';
import { XIcon } from 'lucide-react';
import { createContext, useContext } from 'react';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  BARE_INPUT_CLASS,
  INPUT_CLASS,
  INPUT_CLEAR_CLASS,
  INPUT_GROUP_CLASS,
  TEXTAREA_CLASS,
} from './styles.ts';

/*
 * UI SDK's Input, InputGroup, InputClear and Textarea, drawn in the
 * tokens. UI SDK does the work: it wires the input to the Field around
 * it, reports why the value changed, and shows the clear button only
 * while there is text to clear. This adds only how each part looks.
 */

/** A UI SDK part's props, with a class name that is only a string. */
type Styled<Props> = Omit<Props, 'className'> & {
  /** Added last, so it wins over the part's own classes. */
  readonly className?: string;
};

export type InputProps = Styled<ComponentProps<typeof InputPrimitive>>;
export type InputGroupProps = Styled<
  ComponentProps<typeof InputGroupPrimitive>
>;
export type InputClearProps = Styled<
  ComponentProps<typeof InputClearPrimitive>
>;
export type TextareaProps = Styled<ComponentProps<typeof TextareaPrimitive>>;

// Whether an input sits in a group, which then draws the box for it.
const InGroup = createContext(false);

/** A line of text: a name, an email address, a search. */
export function Input({ className, ...props }: InputProps) {
  const inGroup = useContext(InGroup);
  return (
    <InputPrimitive
      {...props}
      className={cn(inGroup ? BARE_INPUT_CLASS : INPUT_CLASS, className)}
    />
  );
}

/** Holds an Input with text, icons or an InputClear beside it. */
export function InputGroup({ className, ...props }: InputGroupProps) {
  return (
    <InGroup value={true}>
      <InputGroupPrimitive
        {...props}
        className={cn(INPUT_GROUP_CLASS, className)}
      />
    </InGroup>
  );
}

/**
 * Empties the input in its group and focuses it again. It shows only
 * while there is text. An ✕ unless given children; name it for what it
 * clears, such as "Clear search".
 */
export function InputClear({
  className,
  children,
  'aria-label': label = 'Clear',
  ...props
}: InputClearProps) {
  return (
    <InputClearPrimitive
      {...props}
      aria-label={label}
      className={cn(INPUT_CLEAR_CLASS, className)}
    >
      {children ?? <XIcon aria-hidden="true" />}
    </InputClearPrimitive>
  );
}

/** Lines of text, such as a message or a note. `autoResize` grows it. */
export function Textarea({ className, ...props }: TextareaProps) {
  return (
    <TextareaPrimitive {...props} className={cn(TEXTAREA_CLASS, className)} />
  );
}
