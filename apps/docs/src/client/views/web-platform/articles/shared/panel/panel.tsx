import type { ReactNode } from 'react';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';
import { useShownTheme } from '../../../shared/index.ts';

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
