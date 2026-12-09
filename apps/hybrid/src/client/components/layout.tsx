import type { ReactNode } from 'react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import {
  SidebarLink,
  SidebarSection,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { ShellUpdate } from '@kestack/web-platform/shell';
import shell from '../../../shell.config.ts';
import { router } from '../../shared/pages/index.ts';
import { ThemeToggle } from './theme-toggle.tsx';

/*
 * What is around every page, as the docs lay theirs out: a bar with the
 * app's name, the theme and the Account, the sidebar of the five pages beside the page
 * from the `lg` width, and above it on a phone, as one row of links that
 * scrolls sideways. The bar leaves room for a notch, and inside an app
 * older than the site needs, says to update it.
 */

const NAV = [
  { to: router.Overview(), label: 'Overview' },
  { to: router.Downloads(), label: 'Downloads' },
  { to: router.Sync(), label: 'Sync' },
  { to: router.Auth(), label: 'Auth' },
  { to: router.SelfTest(), label: 'Self-test' },
] as const;

const column = 'mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8';

export function Layout({
  account,
  children,
}: {
  readonly account: ReactNode;
  readonly children: ReactNode;
}) {
  const { route } = useRouter<typeof router.route.Type>();
  const current = (tag: string) => route._tag === tag;
  return (
    <div className="flex min-h-dvh flex-col pt-[env(safe-area-inset-top)]">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-sm">
        <ShellUpdate shell={shell} />
        <div className={`${column} flex h-14 items-center gap-3`}>
          <span className="shrink-0 font-semibold tracking-tight">Hybrid</span>
          <ul className="flex min-w-0 flex-1 gap-1 overflow-x-auto py-1.5 [scrollbar-width:none] lg:hidden">
            {NAV.map(({ to, label }) => (
              <li key={label} className="shrink-0">
                <Router.Link
                  to={to}
                  aria-current={current(to._tag) ? 'page' : undefined}
                  className="flex h-8 items-center rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground pointer-coarse:h-10"
                >
                  {label}
                </Router.Link>
              </li>
            ))}
          </ul>
          <span className="hidden flex-1 lg:block" />
          <ThemeToggle />
          {account}
        </div>
      </header>
      <div
        className={`${column} grid flex-1 gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]`}
      >
        <aside className="hidden lg:block">
          <nav aria-label="Pages" className="sticky top-14 pt-8">
            <SidebarSection title="Hybrid">
              {NAV.map(({ to, label }) => (
                <SidebarLink
                  key={label}
                  current={current(to._tag)}
                  render={<Router.Link to={to} />}
                >
                  {label}
                </SidebarLink>
              ))}
            </SidebarSection>
          </nav>
        </aside>
        <main className="min-w-0 py-8 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
