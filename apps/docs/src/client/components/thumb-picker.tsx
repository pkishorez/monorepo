import { Router, useRouter } from '@kestack/kabuki/routing';
import {
  ThumbPicker,
  type Choice,
} from '@kestack/web-platform/ui/blocks/thumb-picker';
import { useEffect, useMemo, useState } from 'react';
import { PACKAGES } from '../../shared/index.ts';
import type { Package, Route } from '../../shared/index.ts';
import { PackageMark } from './brand.tsx';
import { docRoute, packageAt, packageRoute, slugAt } from './package-link.tsx';

/*
 * The site's Thumb Picker: on a touch screen, the left thumb resting
 * still while another finger swipes walks every package, its sections and
 * their pages, from the page shown. Lifting on a package goes to its
 * landing page, and on a page to that page. It moves by clicking a link
 * drawn for the choice, as the search does, so the Router moves as it
 * does for any link.
 */

const LINK_ID = 'thumb-picker-link';

const MARKS = Object.fromEntries(
  PACKAGES.map((pkg) => [
    pkg.id,
    ({ className }: { readonly className?: string }) => (
      <PackageMark id={pkg.id} {...(className ? { className } : {})} />
    ),
  ]),
) as Record<Package['id'], NonNullable<Choice['icon']>>;

const treeOf = (go: (route: Route) => void): ReadonlyArray<Choice> =>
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

/** Where the walk starts: the package, section and page shown. */
const startOf = (route: Route): ReadonlyArray<string> => {
  const id = packageAt(route);
  if (id === undefined) return [];
  const slug = slugAt(route);
  if (slug === undefined) return [id];
  const pkg = PACKAGES.find((one) => one.id === id)!;
  return [id, pkg.contents.sectionOf(slug).title, slug];
};

// A short tap on phones that can, for each Lock and move.
const buzz = (feedback: string) => {
  if (feedback === 'wrong') navigator.vibrate?.([8, 40, 8]);
  else navigator.vibrate?.(feedback === 'lock' ? 12 : 6);
};

export function DocsThumbPicker() {
  const { route } = useRouter<Route>();
  const [to, setTo] = useState<Route>();
  const tree = useMemo(() => treeOf(setTo), []);
  useEffect(() => {
    if (to === undefined) return;
    document.getElementById(LINK_ID)?.click();
    setTo(undefined);
  }, [to]);
  return (
    <>
      <ThumbPicker
        title="ke stack"
        tree={tree}
        start={startOf(route)}
        onFeedback={buzz}
      />
      {to && (
        <Router.Link id={LINK_ID} to={to} hidden aria-hidden="true">
          {''}
        </Router.Link>
      )}
    </>
  );
}
