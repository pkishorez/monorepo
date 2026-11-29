import type { ReactNode } from 'react';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui-v2/foundations';
import { useShownTheme } from '../../theme-switch/index.ts';

/*
 * A part of the page drawn in UI v2, in the theme the page shows: its
 * text is set by v2's type, not the docs site's.
 */

export function Panel({ children }: { readonly children: ReactNode }) {
  const theme = useShownTheme();
  return (
    <div
      {...{ [THEME_ATTRIBUTE]: theme }}
      className="my-5 rounded-2xl border border-border bg-background p-3 text-foreground"
    >
      {children}
    </div>
  );
}
