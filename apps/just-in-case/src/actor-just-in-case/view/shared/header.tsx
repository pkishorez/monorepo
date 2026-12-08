import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { MoonIcon, SunIcon } from 'lucide-react';
import { Theme } from './theme.ts';
import { Wordmark } from './wordmark.tsx';

function ThemeToggle() {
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

export function Header({ children }: { readonly children?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-4">
      <Wordmark />
      <div className="flex min-w-0 items-center gap-1">
        {children}
        <ThemeToggle />
      </div>
    </header>
  );
}
