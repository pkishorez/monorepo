import {
  TooltipContent as ContentPrimitive,
  TooltipShortcut as ShortcutPrimitive,
} from '@ui-sdk/react/tooltip';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { CONTENT_CLASS, SHORTCUT_CLASS } from './styles.ts';

export type TooltipContentProps = Omit<
  ComponentProps<typeof ContentPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the tip's own classes. */
  readonly className?: string;
};

/** The tip, beside its trigger: plain words, never anything to press. */
export function TooltipContent({ className, ...props }: TooltipContentProps) {
  return (
    <ContentPrimitive {...props} className={cn(CONTENT_CLASS, className)} />
  );
}

export type TooltipShortcutProps = Omit<
  ComponentProps<typeof ShortcutPrimitive>,
  'className'
>;

/** The tooltip's `shortcut`, after its words, as this platform writes it. */
export function TooltipShortcut(props: TooltipShortcutProps) {
  return <ShortcutPrimitive {...props} className={SHORTCUT_CLASS} />;
}

export { Tooltip, TooltipTrigger } from '@ui-sdk/react/tooltip';
