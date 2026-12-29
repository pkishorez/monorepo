import { useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { answerPress, shake } from '../shared/index.ts';
import { ROW_CAPTION_CLASS, ROW_CLASS, ROW_TITLE_CLASS } from './styles.ts';
import { Switch, type SwitchProps } from './switch.tsx';

const answerRow = answerPress<HTMLLabelElement>();

export type SwitchRowProps = Omit<SwitchProps, 'aria-label' | 'className'> & {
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
 * The row washes the moment it is touched. Disabled, a press shakes the
 * Switch and changes nothing.
 */
export function SwitchRow({
  title,
  caption,
  className,
  disabled = false,
  ...props
}: SwitchRowProps) {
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
      className={cn(ROW_CLASS, className)}
    >
      <span className="min-w-0 flex-1">
        <span className={ROW_TITLE_CLASS}>{title}</span>
        {caption !== undefined && caption !== null && (
          <span className={ROW_CAPTION_CLASS}>{caption}</span>
        )}
      </span>
      <Switch {...props} ref={track} disabled={disabled} />
    </label>
  );
}
