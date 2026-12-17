import { useLayoutEffect, useRef } from 'react';
import { Router } from '@kestack/kabuki/react/routing';
import { SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';
import { MenuIcon } from 'lucide-react';
import { MONOREPO, PACKAGES, packageOf } from '../../../content/index.ts';
import type { routes } from '../../../routes.ts';
import { StackBrand } from './brand.tsx';
import { GithubLink } from './github-link.tsx';
import { PackageLink, packageAt } from './package-link.tsx';
import { Search } from './search.tsx';
import { column } from './styles.ts';
import { ThemeToggle } from './theme-toggle.tsx';

export function Header() {
  const { route } = Router.useRouter<typeof routes>();
  const here = packageAt(route);
  const row = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const list = row.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list || !current) return;
    list.scrollLeft =
      current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, [here]);

  return (
    <header className="sticky top-0 z-sticky border-b border-border bg-background/90 backdrop-blur-sm">
      <div className={`${column} flex h-14 items-center gap-2 sm:gap-3`}>
        {here !== undefined && (
          <SidebarTrigger
            aria-label="Open the menu"
            className="-ml-1.5 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <MenuIcon className="size-4" />
          </SidebarTrigger>
        )}
        <StackBrand />
        <span
          aria-hidden
          className="hidden h-5 w-px shrink-0 bg-border lg:block"
        />
        <span aria-hidden className="flex-1 lg:hidden" />
        <nav
          aria-label="Packages"
          className="-my-2 hidden min-w-0 flex-1 lg:block"
        >
          <ul
            ref={row}
            className="flex snap-x items-center gap-0.5 overflow-x-auto overscroll-x-contain px-2 py-2 [scrollbar-width:none] lg:px-0 [&::-webkit-scrollbar]:hidden"
          >
            {PACKAGES.map((entry) => (
              <li key={entry.id} className="shrink-0 snap-start">
                <PackageLink
                  id={entry.id}
                  current={entry.id === here}
                  className="flex h-8 items-center rounded-full px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring pointer-coarse:h-10"
                >
                  {entry.name}
                </PackageLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex shrink-0 items-center gap-1">
          <Search />
          <GithubLink
            {...(here
              ? { href: `${MONOREPO}/tree/main/${packageOf(here).code}` }
              : {})}
          />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
