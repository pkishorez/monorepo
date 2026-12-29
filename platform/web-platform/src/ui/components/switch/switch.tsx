import { Switch as Primitive, SwitchThumb } from '@ui-sdk/react/switch';
import type { ComponentProps } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import { answerPress } from '../shared/index.ts';
import { SWITCH_CLASS, THUMB_CLASS } from './styles.ts';

export type SwitchProps = Omit<
  ComponentProps<typeof Primitive>,
  'className' | 'children'
> & {
  /** Added last, so it wins over the switch's own classes. */
  readonly className?: string;
};

export function Switch({ className, ...props }: SwitchProps) {
  return (
    <Primitive
      {...props}
      onPointerDown={answerPress(props.onPointerDown)}
      onCheckedChange={(checked, details) => {
        feedback('change');
        props.onCheckedChange?.(checked, details);
      }}
      className={cn(SWITCH_CLASS, className)}
    >
      <SwitchThumb className={THUMB_CLASS} />
    </Primitive>
  );
}
