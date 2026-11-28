import type { ReactNode } from 'react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import { router } from '../logic/shared/index.ts';
import { ThemeToggle } from './theme.tsx';

const NAV = [
  { to: router.Plugins(), label: 'Plugins' },
  { to: router.Computers(), label: 'Computers' },
] as const;

export function Body({
  account,
  page,
  notFound,
}: {
  readonly account: ReactNode;
  readonly page: ReactNode;
  readonly notFound: string | null;
}) {
  const { route } = useRouter<typeof router.route.Type>();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background">
        <nav className="mx-auto flex h-14 w-full max-w-5xl items-center gap-3 px-5 text-sm sm:gap-6">
          <span className="shrink-0 font-semibold tracking-tight">Connect</span>
          <ul className="flex min-w-0 flex-1 gap-1 overflow-x-auto py-1.5">
            {NAV.map(({ to, label }) => (
              <li key={label} className="shrink-0">
                <Router.Link
                  to={to}
                  aria-current={
                    route._tag === to._tag ||
                    route._tag.startsWith(`${to._tag}.`) ||
                    (to._tag === 'Plugins' && route._tag === 'Plugin')
                      ? 'page'
                      : undefined
                  }
                  className="rounded-md px-2.5 py-1.5 text-muted-foreground transition-colors duration-150 hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground"
                >
                  {label}
                </Router.Link>
              </li>
            ))}
          </ul>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            {account}
          </div>
        </nav>
      </header>
      <main
        className={
          route._tag === 'Plugin'
            ? 'mx-auto w-full max-w-5xl flex-1 px-5 pt-6 pb-0 md:pb-6'
            : 'mx-auto w-full max-w-5xl flex-1 px-5 pt-10 pb-24 *:max-w-3xl'
        }
      >
        {notFound !== null ? (
          <p className="text-sm text-muted-foreground">
            Nothing at <code>{notFound}</code>.
          </p>
        ) : (
          page
        )}
      </main>
    </div>
  );
}
