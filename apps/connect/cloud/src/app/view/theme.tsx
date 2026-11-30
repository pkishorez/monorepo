import { MoonIcon, SunIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { createTheme } from '@kestack/web-platform/ui/foundations';

const cookieDomain =
  typeof location === 'undefined'
    ? undefined
    : location.hostname.endsWith('.kishore.app')
      ? 'kishore.app'
      : location.hostname.endsWith('.kishore.computer')
        ? 'kishore.computer'
        : undefined;

export const Theme = createTheme({ cookieDomain, defaultTheme: 'dark' });

export function ThemeToggle() {
  const { scheme, setTheme } = Theme.useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(scheme === 'dark' ? 'light' : 'dark')}
      aria-label={scheme === 'dark' ? 'Use light theme' : 'Use dark theme'}
      className="text-muted-foreground"
    >
      {scheme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}
