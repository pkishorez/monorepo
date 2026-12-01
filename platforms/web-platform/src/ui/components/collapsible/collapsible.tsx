import {
  CollapsiblePanel as PanelPrimitive,
  CollapsibleTrigger as TriggerPrimitive,
} from '@ui-sdk/react/collapsible';
import { ChevronRightIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { CHEVRON_CLASS, PANEL_CLASS, TRIGGER_CLASS } from './styles.ts';

/*
 * UI SDK's Collapsible, drawn in the tokens: a line that shows and hides
 * what is under it, such as a tool's long output or the steps behind an
 * answer. UI SDK does everything it does: open or closed, owned or kept
 * by the app, the trigger's state for screen readers, a panel kept in the
 * page while closed, or found by the browser's find in page. This draws
 * the trigger as a quiet line with a chevron, and the panel plain.
 */

export type CollapsibleTriggerProps = Omit<
  ComponentProps<typeof TriggerPrimitive>,
  'className' | 'children'
> & {
  /** What is folded, said in a few words: "Ran 3 commands". */
  readonly children?: ReactNode;
  /** Whether a chevron after the words says it opens. On by default. */
  readonly chevron?: boolean;
  /** Added last, so it wins over the trigger's own classes. */
  readonly className?: string;
};

/** The line that opens and closes the panel. */
export function CollapsibleTrigger({
  children,
  chevron = true,
  className,
  ...props
}: CollapsibleTriggerProps) {
  return (
    <TriggerPrimitive {...props} className={cn(TRIGGER_CLASS, className)}>
      {children}
      {chevron && <ChevronRightIcon aria-hidden className={CHEVRON_CLASS} />}
    </TriggerPrimitive>
  );
}

export type CollapsiblePanelProps = Omit<
  ComponentProps<typeof PanelPrimitive>,
  'className'
> & {
  /** Added last, so it wins over the panel's own classes. */
  readonly className?: string;
};

/** What is shown while open. It leaves the page while closed, unless kept. */
export function CollapsiblePanel({
  className,
  ...props
}: CollapsiblePanelProps) {
  return <PanelPrimitive {...props} className={cn(PANEL_CLASS, className)} />;
}

// Draws nothing of its own: it holds the trigger and the panel.
export { Collapsible } from '@ui-sdk/react/collapsible';
