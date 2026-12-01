import {
  TooltipContent as ContentPrimitive,
  TooltipShortcut as ShortcutPrimitive,
} from '@ui-sdk/react/tooltip';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { CONTENT_CLASS, SHORTCUT_CLASS } from './styles.ts';

/*
 * UI SDK's Tooltip, drawn in the tokens: a few words that name a control
 * or add a hint, shown when the pointer rests on it or focus reaches it.
 * UI SDK does everything a tooltip does: the wait before it opens, one
 * opening at once after another, naming or describing its trigger,
 * Escape, where it lands. This adds only how the tip looks.
 *
 * A finger has no hover, so a tip is never the only way to learn
 * something: an icon button keeps its `aria-label`. The trigger is left
 * undrawn: render it as a Button.
 */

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

// Draw nothing of their own: the root holds the state, and the trigger
// is rendered as a Button.
export { Tooltip, TooltipTrigger } from '@ui-sdk/react/tooltip';
