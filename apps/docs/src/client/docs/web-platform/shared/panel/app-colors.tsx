import type { CSSProperties, ReactNode } from 'react';
import { schemeOf } from '@kestack/web-platform/ui/foundations';
import { useShownTheme } from './shown-theme.ts';

/*
 * The status colors an app sets for the blocks that read them: Status
 * dot's tones, and Stale banner's surfaces. These are Connect's, from its
 * DESIGN.md, in the shown theme's light or dark. Without them each block
 * falls back to a neutral.
 */

const COLORS = {
  light: {
    '--status-ready': 'oklch(0.6 0.15 150)',
    '--status-busy': 'oklch(0.65 0.13 70)',
    '--status-failed': 'var(--destructive)',
    '--status-idle': 'oklch(0.708 0 0)',
    '--failed-foreground': 'oklch(0.52 0.2 27)',
    '--failed-surface': 'oklch(0.975 0.015 27)',
    '--failed-border': 'oklch(0.9 0.05 27)',
    '--stale-surface': 'oklch(0.97 0.012 85)',
    '--stale-foreground': 'oklch(0.45 0.05 75)',
  },
  dark: {
    '--status-ready': 'oklch(0.74 0.15 150)',
    '--status-busy': 'oklch(0.8 0.13 75)',
    '--status-failed': 'var(--destructive)',
    '--status-idle': 'oklch(0.556 0 0)',
    '--failed-foreground': 'oklch(0.76 0.12 22)',
    '--failed-surface': 'oklch(0.21 0.035 25)',
    '--failed-border': 'oklch(0.33 0.07 25)',
    '--stale-surface': 'oklch(0.21 0.02 80)',
    '--stale-foreground': 'oklch(0.82 0.06 80)',
  },
} as const;

/** Its children, with an app's status colors set for the shown theme. */
export function AppColors({ children }: { readonly children: ReactNode }) {
  const theme = useShownTheme();
  return <div style={COLORS[schemeOf(theme)] as CSSProperties}>{children}</div>;
}
