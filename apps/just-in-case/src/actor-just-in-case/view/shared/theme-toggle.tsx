import { Button } from '@kestack/web-platform/ui/components/button';
import { MoonIcon, SunIcon } from 'lucide-react';
import { Theme } from './theme.ts';

export function ThemeToggle() {
  const { scheme, setTheme } = Theme.useTheme();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      flush="end"
      aria-label={scheme === 'dark' ? 'Use light theme' : 'Use dark theme'}
      className="text-muted-foreground"
      onClick={() => setTheme(scheme === 'dark' ? 'light' : 'dark')}
    >
      <MoonIcon className="dark:hidden" />
      <SunIcon className="hidden dark:block" />
    </Button>
  );
}
