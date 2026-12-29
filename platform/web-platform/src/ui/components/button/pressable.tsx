import type { ComponentProps } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import { answerPress } from '../shared/index.ts';
import { PRESSABLE_CLASS } from './styles.ts';

/**
 * A button with no look of its own, for what no `Button` fits, such as a tile.
 *
 * It answers a finger as every button does: it sinks, and it is felt. Set
 * `--press-weight` in `className` to say how far it goes.
 */
export function Pressable({
  className,
  onPointerDown,
  ...props
}: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      {...props}
      onPointerDown={answerPress(onPointerDown, () => feedback('press'))}
      className={cn(PRESSABLE_CLASS, className)}
    />
  );
}
