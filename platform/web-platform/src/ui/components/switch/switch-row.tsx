import { useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  answerPress,
  CONTROL_ROW,
  ControlWords,
  shake,
  useControlName,
} from '../shared/index.ts';
import { Switch, type SwitchProps } from './switch.tsx';

const answerRow = answerPress<HTMLLabelElement>();

export type SwitchRowProps = Omit<
  SwitchProps,
  'aria-label' | 'className' | 'title'
> & {
  /** Names the setting, and stays the same on or off. */
  readonly title: ReactNode;
  readonly caption?: ReactNode;
  /** Added last to the row, so it wins over the row's own classes. */
  readonly className?: string;
};

/**
 * A setting that applies at once: its name, a caption and a Switch, in one
 * label, so a press anywhere on the row flips it.
 *
 * The row sinks the moment it is touched. Disabled, a press shakes the
 * Switch and changes nothing.
 */
export function SwitchRow({
  title,
  caption,
  className,
  disabled = false,
  ...props
}: SwitchRowProps) {
  const name = useControlName(caption);
  const track = useRef<HTMLButtonElement>(null);
  const refuse = (event: PointerEvent<HTMLLabelElement>) => {
    if (!disabled) return answerRow(event);
    if (track.current === null) return;
    if (event.target instanceof Node && track.current.contains(event.target))
      return;
    shake(track.current);
  };
  return (
    <label
      data-disabled={disabled ? '' : undefined}
      onPointerDown={refuse}
      className={cn(CONTROL_ROW, className)}
    >
      <ControlWords title={title} caption={caption} name={name} />
      <Switch {...props} {...name} ref={track} disabled={disabled} />
    </label>
  );
}
