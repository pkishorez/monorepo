import { Switch as Primitive, SwitchThumb } from '@ui-sdk/react/switch';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { refuseWhenDisabled } from '../../shared/index.ts';
import { SWITCH_CLASS, THUMB_CLASS } from './styles.ts';

/*
 * UI SDK's Switch, drawn in the tokens. UI SDK does everything a switch
 * does: on and off, the hidden native input a form submits, a label that
 * toggles it, a change that can be held while it saves. This adds only
 * how it looks. The thumb is drawn inside, so a switch takes no children.
 */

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
      onPointerDown={refuseWhenDisabled(props.onPointerDown)}
      className={cn(SWITCH_CLASS, className)}
    >
      <SwitchThumb className={THUMB_CLASS} />
    </Primitive>
  );
}
