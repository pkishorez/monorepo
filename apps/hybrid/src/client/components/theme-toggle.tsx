import { Button } from '@kestack/web-platform/ui/components/button';
import { MoonIcon, SunIcon } from 'lucide-react';
import { Theme } from './theme.ts';

/** Switches between light and dark; the icon follows `<html>`, so it is right from the first paint. */
export function ThemeToggle() {
  const { scheme, setTheme } = Theme.useTheme();
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(scheme === 'dark' ? 'light' : 'dark')}
      aria-label="Switch theme"
      className="shrink-0 text-muted-foreground"
    >
      <MoonIcon className="dark:hidden" />
      <SunIcon className="hidden dark:block" />
    </Button>
  );
}
