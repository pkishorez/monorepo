import { Router, useRouter } from '@kestack/kabuki/routing';
import {
  SidebarGroup,
  SidebarLink,
  SidebarSection,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { ArrowUpRightIcon } from 'lucide-react';
import { packageOf } from '../../shared/index.ts';
import type { Package, Route } from '../../shared/index.ts';
import { docRoute, slugAt } from './package-link.tsx';
import { PackageSwitcher } from './package-switcher.tsx';

/*
 * A package's docs, section by section, as its table of contents says.
 * First, held at the top as the list scrolls, which package this is and
 * the way to any other, or back to the stack's home. Then every section,
 * open, as the Web Platform's sidebar lists them: a heading, a Part's
 * import path under it in mono, and its pages hanging off one line below,
 * in groups whose titles are in the site's accent, the page shown marked
 * by a bar on the line.
 */

export function Sidebar({ id }: { readonly id: Package['id'] }) {
  const { route } = useRouter<Route>();
  const current = slugAt(route);
  const pkg = packageOf(id);
  const fullScreen = pkg.contents.fullScreen;

  return (
    <nav aria-label={`${pkg.name} docs`} className="space-y-7">
      <div className="sticky top-0 z-sticky -mx-1 bg-background px-1 pt-4 pb-1 lg:pt-8 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-5 after:bg-linear-to-b after:from-background after:to-transparent">
        <PackageSwitcher id={id} />
      </div>
      {pkg.contents.sections.map((section) => (
        <SidebarSection
          key={section.title}
          title={section.title}
          {...(section.path ? { path: section.path } : {})}
        >
          {section.groups.map((group, index) => (
            <SidebarGroup
              key={group.title ?? index}
              {...(group.title
                ? {
                    title: (
                      <span className="text-(--field-accent)">
                        {group.title}
                      </span>
                    ),
                  }
                : {})}
            >
              {group.docs.map((doc) => (
                <SidebarLink
                  key={doc.slug}
                  current={current === doc.slug}
                  render={<Router.Link to={docRoute(id, doc.slug)} />}
                >
                  <span className="min-w-0 flex-1 truncate">{doc.title}</span>
                </SidebarLink>
              ))}
              {fullScreen &&
                group.docs.some((doc) => doc.slug === fullScreen.after) && (
                  <SidebarLink
                    href={fullScreen.href}
                    target="_blank"
                    rel="noreferrer"
                    className="group gap-2"
                  >
                    <span className="min-w-0 flex-1 truncate">Full screen</span>
                    <ArrowUpRightIcon className="size-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </SidebarLink>
                )}
            </SidebarGroup>
          ))}
        </SidebarSection>
      ))}
    </nav>
  );
}
