import { useShortcutHint } from '@ui-sdk/react/shortcuts';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { KBD_CLASS } from './styles.ts';

export type KbdProps = Omit<ComponentProps<'kbd'>, 'className'> & {
  /** A shortcut, such as `"mod+k"`, shown as this platform writes it. */
  readonly keys?: string;
  /** Added last, so it wins over the key's own classes. */
  readonly className?: string;
};

function Shortcut({ keys }: { readonly keys: string }) {
  return useShortcutHint(keys).text;
}

/**
 * A key, or a shortcut, shown as a key cap: "Esc", "⌘K".
 *
 * `keys`, such as `"mod+k"`, is shown as this platform writes it: `⌘K` on
 * a Mac and `Ctrl+K` elsewhere. Children are shown as they are.
 */
export function Kbd({ keys, className, children, ...props }: KbdProps) {
  return (
    <kbd data-slot="kbd" {...props} className={cn(KBD_CLASS, className)}>
      {keys === undefined ? children : <Shortcut keys={keys} />}
    </kbd>
  );
}
