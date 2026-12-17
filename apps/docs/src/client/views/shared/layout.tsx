import { useSyncExternalStore, type ReactNode } from 'react';
import { Router } from '@kestack/kabuki/react/routing';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Sidebar as Menu } from '@kestack/web-platform/ui/blocks/sidebar';
import type { routes } from '../../../routes.ts';
import { Footer } from './footer.tsx';
import { Header } from './header.tsx';
import { packageAt } from './package-link.tsx';
import { PackageTabs } from './package-tabs.tsx';
import { Progress } from './progress.tsx';
import { SiteNav } from './site-nav.tsx';
import { DocsThumbPicker } from './thumb-picker.tsx';

function followPage(change: () => void) {
  window.addEventListener('scroll', change, { passive: true });
  return () => window.removeEventListener('scroll', change);
}

const atStart = () => window.scrollX <= 0;

export function Layout({ children }: { readonly children: ReactNode }) {
  const { route } = Router.useRouter<typeof routes>();
  const atLeft = useSyncExternalStore(followPage, atStart, () => true);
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
        <Menu breakpoint="lg" swipe={inPackage && atLeft}>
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
