import {
  CollapsiblePanel as PanelPrimitive,
  CollapsibleTrigger as TriggerPrimitive,
} from '@ui-sdk/react/collapsible';
import { ChevronRightIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import { CHEVRON_CLASS, PANEL_CLASS, TRIGGER_CLASS } from './styles.ts';

export type CollapsibleTriggerProps = Omit<
  ComponentProps<typeof TriggerPrimitive>,
  'className' | 'children'
> & {
  /** What is folded, said in a few words: "Ran 3 commands". */
  readonly children?: ReactNode;
  /** Whether a chevron after the words says it opens, on by default. */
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

/** What is shown while open, out of the page while closed unless kept. */
export function CollapsiblePanel({
  className,
  ...props
}: CollapsiblePanelProps) {
  return <PanelPrimitive {...props} className={cn(PANEL_CLASS, className)} />;
}

export { Collapsible } from '@ui-sdk/react/collapsible';
