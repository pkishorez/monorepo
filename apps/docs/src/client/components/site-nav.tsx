import { Router, useRouter } from '@kestack/kabuki/routing';
import {
  SidebarClose,
  SidebarGroup,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { XIcon } from 'lucide-react';
import { router, shelved } from '../../shared/index.ts';
import type { Route } from '../../shared/index.ts';
import { PackageMark } from './brand.tsx';
import { packageAt, packageRoute } from './package-link.tsx';
import { Sidebar } from './sidebar.tsx';

/*
 * The site's sidebar, on every page: the Web Platform's sidebar panel, a
 * column held still beside the page from the `lg` width, and below it a
 * drawer with a close button on top. In a package's place it is that
 * package's docs; on the stack's home, every package, shelf by shelf.
 */

export function SiteNav() {
  const { route } = useRouter<Route>();
  const here = packageAt(route);
  return (
    <div className="max-lg:contents lg:sticky lg:top-14 lg:z-10 lg:h-[calc(100dvh-3.5rem)]">
      <SidebarPanel
        aria-label="Menu"
        className="lg:h-full lg:w-64 lg:border-r lg:border-border"
      >
        <div className="lg:hidden">
          <SidebarHeader
            end={
              <SidebarClose
                aria-label="Close the menu"
                render={<Button variant="ghost" size="icon" />}
              >
                <XIcon aria-hidden />
              </SidebarClose>
            }
          >
            Menu
          </SidebarHeader>
        </div>
        <div
          data-sidebar-scroll
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:px-4 lg:pb-8"
        >
          {here ? <Sidebar id={here} /> : <Stack />}
        </div>
      </SidebarPanel>
    </div>
  );
}

/** The stack's home in the sidebar: the home itself, then every package on its shelf. */
function Stack() {
  return (
    <nav aria-label="ke stack" className="space-y-7 pt-4 lg:pt-8">
      <SidebarSection title="ke stack">
        <SidebarLink current render={<Router.Link to={router.Home()} />}>
          Home
        </SidebarLink>
      </SidebarSection>
      {shelved().map((shelf) => (
        <SidebarSection key={shelf.id} title={shelf.title}>
          <SidebarGroup>
            {shelf.packages.map((entry) => (
              <SidebarLink
                key={entry.id}
                render={<Router.Link to={packageRoute(entry.id)} />}
                className="gap-2.5"
              >
                <PackageMark id={entry.id} className="size-5" />
                <span className="min-w-0 flex-1 truncate">{entry.name}</span>
              </SidebarLink>
            ))}
          </SidebarGroup>
        </SidebarSection>
      ))}
    </nav>
  );
}
