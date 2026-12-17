import type { ReactNode } from 'react';
import { Router } from '@kestack/kabuki/react/routing';
import type {
  DuneSlug,
  KabukiSlug,
  Package,
  StdToolkitSlug,
  WebPlatformSlug,
} from '../../../content/index.ts';
import { routes } from '../../../routes.ts';
import type { SiteRoute } from '../../../routes.ts';

export const packageRoute = (id: Package['id']): SiteRoute => {
  switch (id) {
    case 'kabuki':
      return routes.Kabuki();
    case 'std-toolkit':
      return routes.StdToolkit();
    case 'web-platform':
      return routes.WebPlatform();
    case 'dune':
      return routes.Dune();
  }
};

export const docRoute = (id: Package['id'], slug: string): SiteRoute => {
  switch (id) {
    case 'kabuki':
      return routes.Kabuki.Doc({ slug: slug as KabukiSlug });
    case 'std-toolkit':
      return routes.StdToolkit.Doc({ slug: slug as StdToolkitSlug });
    case 'web-platform':
      return routes.WebPlatform.Doc({ slug: slug as WebPlatformSlug });
    case 'dune':
      return routes.Dune.Doc({ slug: slug as DuneSlug });
  }
};

export const inPackage = (
  route: SiteRoute | null,
  id: Package['id'],
): boolean => route?._tag === packageRoute(id)._tag;

export const packageAt = (route: SiteRoute | null): Package['id'] | undefined =>
  route === null
    ? undefined
    : route._tag === 'Kabuki'
      ? 'kabuki'
      : route._tag === 'StdToolkit'
        ? 'std-toolkit'
        : route._tag === 'WebPlatform'
          ? 'web-platform'
          : route._tag === 'Dune'
            ? 'dune'
            : undefined;

export const slugAt = (route: SiteRoute | null): string | undefined =>
  route !== null && route._tag !== 'Home' && route.child?._tag === 'Doc'
    ? route.child.params.slug
    : undefined;

export function PackageLink({
  id,
  current,
  className,
  children,
}: {
  readonly id: Package['id'];
  readonly current?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <Router.Link
      to={packageRoute(id)}
      aria-current={current ? 'page' : undefined}
      className={className}
    >
      {children}
    </Router.Link>
  );
}
