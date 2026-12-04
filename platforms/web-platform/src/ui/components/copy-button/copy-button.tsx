import { CheckIcon, CopyIcon, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '../button/index.ts';
import type { ButtonProps } from '../button/index.ts';

/*
 * A Button that copies text, and says for a moment how that went: a
 * check once it is on the clipboard, a cross where the browser refused or
 * has no clipboard. Its name says the same to a screen reader: "Copied",
 * "Couldn't copy". After 1.5 seconds it is a copy button again.
 *
 * With no children it is an icon alone, named by `label`; with children,
 * they are its words beside the icon, and turn to "Copied" too. It is
 * `quiet` by default, as an action under content is.
 */

/** How long it shows how the copy went. */
export const TOLD_MS = 1500;

type Told = 'copied' | 'refused' | null;

export type CopyButtonProps = Omit<
  ButtonProps,
  'children' | 'onClick' | 'aria-label'
> & {
  /** What it copies, or what makes it at the press, for text that is costly to make. */
  readonly text: string | (() => string);
  /** What a press does, as its name: "Copy the code". */
  readonly label: string;
  /** Words beside the icon, such as "Copy the log". An icon alone without them. */
  readonly children?: string;
};

export function CopyButton({
  text,
  label,
  children,
  variant = 'quiet',
  size,
  ...props
}: CopyButtonProps) {
  const [told, setTold] = useState<Told>(null);
  useEffect(() => {
    if (told === null) return;
    const timer = setTimeout(() => setTold(null), TOLD_MS);
    return () => clearTimeout(timer);
  }, [told]);
  const said =
    told === 'copied' ? 'Copied' : told === 'refused' ? 'Couldn’t copy' : null;
  return (
    <Button
      {...props}
      variant={variant}
      size={size ?? (children === undefined ? 'icon-sm' : 'xs')}
      aria-label={children === undefined ? (said ?? label) : undefined}
      onClick={() => {
        // Not returned: a copy is instant, and a pending Button would flash.
        void copy(typeof text === 'string' ? text : text()).then(
          () => setTold('copied'),
          () => setTold('refused'),
        );
      }}
    >
      {told === 'copied' && <CheckIcon aria-hidden />}
      {told === 'refused' && <XIcon aria-hidden />}
      {told === null && <CopyIcon aria-hidden />}
      {children !== undefined && (said ?? children)}
    </Button>
  );
}

const copy = (text: string): Promise<void> =>
  navigator.clipboard?.writeText(text) ??
  Promise.reject(new Error('No clipboard here.'));
