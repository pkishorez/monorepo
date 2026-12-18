import type { ReactNode } from 'react';
import { Router } from '@kestack/kabuki/react/routing';
import { createTheme } from '@kestack/web-platform/theme';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Toaster } from '@kestack/web-platform/ui/components/toast';
import { ArrowRightIcon, MoonIcon, SunIcon } from 'lucide-react';
import { routes } from './routes.js';

const theme = createTheme({ defaultTheme: 'dark' });

export function Shell({ children }: { readonly children: ReactNode }) {
  const { scheme, setTheme } = theme.useTheme();
  const other = scheme === 'dark' ? 'light' : 'dark';

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <header className="grid h-11 shrink-0 grid-cols-[1fr_auto] items-center border-b border-border/50 px-4">
        <span className="text-sm font-medium tracking-tight text-foreground/90">
          DevTools
        </span>
        <Button
          size="icon-sm"
          variant="quiet"
          aria-label={`Use ${other} theme`}
          title={`Use ${other} theme`}
          onClick={() => setTheme(other)}
        >
          {scheme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </Button>
      </header>
      <main className="min-h-0 flex-1 overflow-hidden">{children}</main>
      <Toaster />
    </div>
  );
}

export function NotFound() {
  return (
    <div className="grid h-full place-items-center px-6">
      <div className="text-center">
        <p className="text-sm font-medium">Page not found</p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          There is nothing at this address.
        </p>
        <Router.Link
          to={routes.Kabuki()}
          className="mt-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          Open Kabuki <ArrowRightIcon className="size-3.5" />
        </Router.Link>
      </div>
    </div>
  );
}
