import { useShortcutHint } from '@ui-sdk/react/shortcuts';
import type { ComponentProps } from 'react';
import { cn } from '../../foundations/index.ts';
import { KBD_CLASS } from './styles.ts';

/*
 * A key, or a shortcut, shown as a key cap: "Esc", "Space", "⌘K". Only
 * drawn: it says which key does something, and the app handles the key.
 *
 * `keys`, such as `"mod+k"`, is written once and shown as this platform
 * writes it, `⌘K` on a Mac and `Ctrl+K` elsewhere, by UI SDK, which
 * draws the server's guess first and corrects it once the page runs, so
 * the two never disagree. Children are shown as they are.
 */

export type KbdProps = Omit<ComponentProps<'kbd'>, 'className'> & {
  /** A shortcut, such as `"mod+k"`, shown as this platform writes it. */
  readonly keys?: string;
  /** Added last, so it wins over the key's own classes. */
  readonly className?: string;
};

function Shortcut({ keys }: { readonly keys: string }) {
  return useShortcutHint(keys).text;
}

export function Kbd({ keys, className, children, ...props }: KbdProps) {
  return (
    <kbd data-slot="kbd" {...props} className={cn(KBD_CLASS, className)}>
      {keys === undefined ? children : <Shortcut keys={keys} />}
    </kbd>
  );
}
