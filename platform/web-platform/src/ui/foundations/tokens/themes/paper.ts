import type { ThemeDefinition } from '../tokens.ts';

export const paper: ThemeDefinition<'paper'> = {
  name: 'paper',
  scheme: 'light',
  about:
    'Warm cream, with sepia ink for text, and a deep ink blue for the one main action. Tighter corners, like printed cards.',
  values: {
    radius: '0.375rem',
    background: 'oklch(0.975 0.012 85)',
    foreground: 'oklch(0.25 0.02 60)',
    card: 'oklch(0.99 0.008 85)',
    'card-foreground': 'oklch(0.25 0.02 60)',
    popover: 'oklch(0.995 0.005 85)',
    'popover-foreground': 'oklch(0.25 0.02 60)',
    primary: 'oklch(0.43 0.1 255)',
    'primary-foreground': 'oklch(0.99 0 0)',
    secondary: 'oklch(0.93 0.02 80)',
    'secondary-foreground': 'oklch(0.3 0.025 55)',
    muted: 'oklch(0.94 0.015 80)',
    'muted-foreground': 'oklch(0.5 0.025 60)',
    accent: 'oklch(0.92 0.03 75)',
    'accent-foreground': 'oklch(0.3 0.025 55)',
    destructive: 'oklch(0.52 0.18 30)',
    success: 'oklch(0.51 0.105 150)',
    warning: 'oklch(0.53 0.11 65)',
    border: 'oklch(0.88 0.02 75)',
    input: 'oklch(0.85 0.025 75)',
    ring: 'oklch(0.6 0.08 60)',
  },
};
