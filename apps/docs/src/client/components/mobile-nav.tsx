import {
  Sidebar as Menu,
  SidebarClose,
  SidebarDrawer,
  SidebarTrigger,
  useSidebarState,
} from '@kestack/web-platform/ui/blocks/sidebar';
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  MenuIcon,
  XIcon,
} from 'lucide-react';
import { useRouter } from '@kestack/kabuki/routing';
import { MONOREPO, PACKAGES } from '../../shared/index.ts';
import type { Route } from '../../shared/index.ts';
import { PackageBrand, PackageMark, StackBrand } from './brand.tsx';
import { Sidebar } from './sidebar.tsx';
import { PackageLink, packageAt } from './package-link.tsx';

/*
 * The menu below the `lg` width, the Web Platform's sidebar as a drawer
 * from the left: inside a package, its sidebar under its name; on the
 * stack's home, the bird's eye view: under the stack's name, each package
 * there is, and at the foot the code and who made it. It opens from the
 * button in the header, or on a touch screen by a swipe right from
 * anywhere on the page, which the Gesture Zone round the whole layout
 * feeds.
 */

/**
 * Where the drawer is put: an element the layout keeps inside its Gesture
 * Zone. Inside the header, whose blur makes it the box fixed things are
 * placed in, it would be the header's height; and outside the zone, a
 * swipe on it would not be heard.
 */
export const MENU_HOST = 'mobile-menu-host';

const host = () => document.getElementById(MENU_HOST);

export function MobileNav() {
  const { route } = useRouter<Route>();
  const here = packageAt(route);
  return (
    <Menu breakpoint="lg">
      <SidebarTrigger
        aria-label="Open the menu"
        className="-ml-1.5 grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <MenuIcon className="size-4" />
      </SidebarTrigger>
      <SidebarDrawer aria-label="Menu" container={host}>
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border pr-3 pl-5">
          <Brand here={here} />
          <SidebarClose
            data-autofocus
            aria-label="Close the menu"
            className="grid size-9 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <XIcon className="size-4" />
          </SidebarClose>
        </div>
        <div
          data-sidebar-scroll
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          {here ? (
            <Sidebar id={here} />
          ) : (
            <ul className="space-y-2">
              {PACKAGES.map((entry) => (
                <li key={entry.id}>
                  <PackageLink
                    id={entry.id}
                    className="group flex items-center gap-3 rounded-xl border border-border bg-card/40 p-3 transition-colors duration-150 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    <PackageMark id={entry.id} className="size-9 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold tracking-tight">
                        {entry.name}
                      </span>
                      <span className="block text-[13px] text-pretty text-muted-foreground">
                        {entry.pitch}
                      </span>
                    </span>
                    <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5" />
                  </PackageLink>
                </li>
              ))}
            </ul>
          )}
        </div>
        {!here && (
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-sm">
            <a
              href={MONOREPO}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-1 text-muted-foreground transition-colors duration-150 hover:text-foreground"
            >
              GitHub
              <ArrowUpRightIcon className="size-3.5" />
            </a>
            <a
              href="https://kishore.app"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-1 font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
            >
              kishore.app
              <ArrowUpRightIcon className="size-3.5" />
            </a>
          </div>
        )}
      </SidebarDrawer>
    </Menu>
  );
}

/** Whose menu this is, at its top: a tap on it shuts the menu, as on any link. */
function Brand({ here }: { readonly here: ReturnType<typeof packageAt> }) {
  const { setOpen } = useSidebarState();
  return (
    <span
      onClick={() => setOpen(false)}
      className="text-[15px] font-semibold tracking-tight"
    >
      {here ? <PackageBrand id={here} /> : <StackBrand />}
    </span>
  );
}
