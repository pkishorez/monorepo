import type { ReactNode } from 'react';
import { ChevronLeftIcon } from 'lucide-react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { router } from '../logic/shared/index.ts';
import { PageSwipe } from './page-swipe.tsx';
import { ThemeToggle } from './theme.tsx';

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
  const home = route._tag === 'Plugins';
  const full = route._tag === 'Plugin';
  return (
    <GestureProvider>
      <GestureZone className="flex min-h-dvh flex-col overflow-x-clip">
        <header className="sticky top-0 z-sticky bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur">
          <nav
            className={
              full
                ? 'mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-4'
                : 'mx-auto flex h-14 w-full max-w-3xl items-center gap-2 px-4'
            }
          >
            <Router.Link
              to={router.Plugins()}
              aria-label={home ? undefined : 'Back to Connect'}
              className={
                home
                  ? 'flex h-11 items-center rounded-lg text-label focus-visible:outline-2 focus-visible:outline-ring'
                  : '-ml-2 flex h-11 items-center gap-0.5 rounded-lg pr-3 pl-1 text-label text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring'
              }
            >
              {!home && <ChevronLeftIcon aria-hidden className="size-5" />}
              Connect
            </Router.Link>
            <div className="ml-auto flex items-center gap-1">
              <ThemeToggle />
              {account}
            </div>
          </nav>
        </header>
        <PageSwipe home={home}>
          <main
            className={
              full
                ? 'mx-auto flex w-full max-w-5xl flex-1 flex-col px-4'
                : 'mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))]'
            }
          >
            {notFound !== null ? (
              <p className="text-body text-muted-foreground">
                Nothing at <code>{notFound}</code>.{' '}
                <Router.Link
                  to={router.Plugins()}
                  className="underline underline-offset-4"
                >
                  Go home
                </Router.Link>
              </p>
            ) : (
              page
            )}
          </main>
        </PageSwipe>
      </GestureZone>
    </GestureProvider>
  );
}
