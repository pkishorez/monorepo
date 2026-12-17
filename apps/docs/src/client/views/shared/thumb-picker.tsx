import { Router } from '@kestack/kabuki/react/routing';
import {
  ThumbPicker,
  type Choice,
} from '@kestack/web-platform/ui/blocks/thumb-picker';
import { useEffect, useMemo, useState } from 'react';
import { PACKAGES } from '../../../content/index.ts';
import type { Package } from '../../../content/index.ts';
import type { routes } from '../../../routes.ts';
import type { SiteRoute } from '../../../routes.ts';
import { PackageMark } from './brand.tsx';
import { docRoute, packageAt, packageRoute, slugAt } from './package-link.tsx';

const LINK_ID = 'thumb-picker-link';

const MARKS = Object.fromEntries(
  PACKAGES.map((pkg) => [
    pkg.id,
    ({ className }: { readonly className?: string }) => (
      <PackageMark id={pkg.id} {...(className ? { className } : {})} />
    ),
  ]),
) as Record<Package['id'], NonNullable<Choice['icon']>>;

const treeOf = (go: (route: SiteRoute) => void): ReadonlyArray<Choice> =>
  PACKAGES.map((pkg) => ({
    id: pkg.id,
    label: pkg.name,
    icon: MARKS[pkg.id],
    onSelect: () => go(packageRoute(pkg.id)),
    children: pkg.contents.sections.map((section) => ({
      id: section.title,
      label: section.title,
      children: section.groups.flatMap((group) =>
        group.docs.map((doc) => ({
          id: doc.slug,
          label: doc.title,
          onSelect: () => go(docRoute(pkg.id, doc.slug)),
        })),
      ),
    })),
  }));

const startOf = (route: SiteRoute | null): ReadonlyArray<string> => {
  const id = packageAt(route);
  if (id === undefined) return [];
  const slug = slugAt(route);
  if (slug === undefined) return [id];
  const pkg = PACKAGES.find((one) => one.id === id)!;
  return [id, pkg.contents.sectionOf(slug).title, slug];
};

const buzz = (feedback: string) => {
  if (feedback === 'wrong') navigator.vibrate?.([8, 40, 8]);
  else navigator.vibrate?.(feedback === 'lock' ? 12 : 6);
};

export function DocsThumbPicker() {
  const { route } = Router.useRouter<typeof routes>();
  const [to, setTo] = useState<SiteRoute>();
  const tree = useMemo(() => treeOf(setTo), []);
  useEffect(() => {
    if (to === undefined) return;
    document.getElementById(LINK_ID)?.click();
    setTo(undefined);
  }, [to]);
  return (
    <>
      <ThumbPicker tree={tree} start={startOf(route)} onFeedback={buzz} />
      {to && (
        <Router.Link id={LINK_ID} to={to} hidden aria-hidden="true">
          {''}
        </Router.Link>
      )}
    </>
  );
}
