import type { ReactNode } from 'react';
import { useRouter } from '@kestack/kabuki/routing';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Sidebar as Menu } from '@kestack/web-platform/ui/blocks/sidebar';
import type { Route } from '../../shared/index.ts';
import { Footer } from './footer.tsx';
import { Header } from './header.tsx';
import { packageAt } from './package-link.tsx';
import { PackageTabs } from './package-tabs.tsx';
import { Progress } from './progress.tsx';
import { SiteNav } from './site-nav.tsx';
import { DocsThumbPicker } from './thumb-picker.tsx';

/**
 * What is around every page: a bar while the Router holds a move, the
 * header, the site's sidebar beside the page and the footer, the same on
 * every page, and below the `lg` width every package in a tab bar at the
 * foot. The sidebar is a column held still from `lg`, and a drawer below
 * it. All of it is one Gesture Zone, so in a package's place a swipe
 * right anywhere pulls out that drawer, and the left thumb held
 * still while another finger swipes walks to any page with the Thumb
 * Picker; the zone keeps text selectable, as a page of words should be.
 */
export function Layout({ children }: { readonly children: ReactNode }) {
  const { route } = useRouter<Route>();
  const inPackage = packageAt(route) !== undefined;
  return (
    <GestureProvider>
      <GestureZone
        className="flex min-h-dvh flex-col"
        style={{
          userSelect: 'auto',
          WebkitUserSelect: 'auto',
          WebkitTouchCallout: 'default',
        }}
      >
        <Menu breakpoint="lg" swipe={inPackage}>
          <Progress />
          <Header />
          <div className="flex flex-1 flex-col lg:flex-row">
            <SiteNav />
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex-1">{children}</div>
              <Footer />
            </div>
          </div>
          <PackageTabs />
          <DocsThumbPicker />
        </Menu>
      </GestureZone>
    </GestureProvider>
  );
}
