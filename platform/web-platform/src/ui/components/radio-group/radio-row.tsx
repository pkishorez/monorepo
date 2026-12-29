import type { ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  answerPress,
  CONTROL_ROW,
  ControlWords,
  useControlName,
} from '../shared/index.ts';
import { Radio, type RadioProps } from './radio-group.tsx';

const answerRow = answerPress<HTMLLabelElement>();

export type RadioRowProps = Omit<
  RadioProps,
  'aria-label' | 'className' | 'title'
> & {
  readonly title: ReactNode;
  readonly caption?: ReactNode;
  /** Added last to the row, so it wins over the row's own classes. */
  readonly className?: string;
};

/**
 * One option of a `RadioGroup` with its name and a caption, in one label.
 *
 * A press anywhere on the row picks it, and the row sinks the moment it is touched.
 */
export function RadioRow({
  title,
  caption,
  className,
  disabled = false,
  ...props
}: RadioRowProps) {
  const name = useControlName(caption);
  return (
    <label
      data-disabled={disabled ? '' : undefined}
      onPointerDown={answerRow}
      className={cn(CONTROL_ROW, className)}
    >
      <Radio {...props} {...name} disabled={disabled} />
      <ControlWords title={title} caption={caption} name={name} />
    </label>
  );
}
