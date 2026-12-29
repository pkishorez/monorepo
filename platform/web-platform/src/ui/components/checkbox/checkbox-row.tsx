import type { ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  answerPress,
  CONTROL_ROW,
  ControlWords,
  useControlName,
} from '../shared/index.ts';
import { Checkbox, type CheckboxProps } from './checkbox.tsx';

const answerRow = answerPress<HTMLLabelElement>();

export type CheckboxRowProps = Omit<
  CheckboxProps,
  'aria-label' | 'className' | 'title'
> & {
  readonly title: ReactNode;
  readonly caption?: ReactNode;
  /** Added last to the row, so it wins over the row's own classes. */
  readonly className?: string;
};

/**
 * A Checkbox with its name and a caption, in one label.
 *
 * A press anywhere on the row ticks it, and the row sinks the moment it is touched.
 */
export function CheckboxRow({
  title,
  caption,
  className,
  disabled = false,
  ...props
}: CheckboxRowProps) {
  const name = useControlName(caption);
  return (
    <label
      data-disabled={disabled ? '' : undefined}
      onPointerDown={answerRow}
      className={cn(CONTROL_ROW, className)}
    >
      <Checkbox {...props} {...name} disabled={disabled} />
      <ControlWords title={title} caption={caption} name={name} />
    </label>
  );
}
