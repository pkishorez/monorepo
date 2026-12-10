import { Mark } from '@kestack/brand/react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { packageOf, router } from '../../shared/index.ts';
import type { Package, Route } from '../../shared/index.ts';
import { inPackage, packageRoute, slugAt } from './package-link.tsx';

/*
 * Whose place a page is in, at the start of the header: the stack's logo on
 * its home, a package's own in its docs.
 */

export function StackBrand() {
  return (
    <Router.Link
      to={router.Home()}
      className="flex shrink-0 items-center gap-2 text-sm font-semibold"
    >
      <Mark id="stack" className="size-5" />
      stack
    </Router.Link>
  );
}

/** A package's mark, by its id: its picture on the stack's tile, in the theme's two colours. */
export function PackageMark({
  id,
  className,
  bare,
}: {
  readonly id: Package['id'];
  readonly className?: string;
  /** The picture alone, in the text's colour, as a tab's icon. */
  readonly bare?: boolean;
}) {
  return (
    <Mark
      id={id}
      {...(className ? { className: `shrink-0 ${className}` } : {})}
      {...(bare ? { bare } : {})}
    />
  );
}

/**
 * A package's logo in its header, marked alpha while it is this early:
 * from a docs page it leads to the package's landing page, and from there
 * out to the stack's home.
 */
export function PackageBrand({ id }: { readonly id: Package['id'] }) {
  const { route } = useRouter<Route>();
  const atLanding = inPackage(route, id) && slugAt(route) === undefined;
  const { name } = packageOf(id);
  return (
    <Router.Link
      to={atLanding ? router.Home() : packageRoute(id)}
      title={atLanding ? 'Back to ke stack' : `${name} home`}
      className="flex shrink-0 items-center gap-2 text-[15px] font-semibold tracking-tight"
    >
      <PackageMark id={id} className="size-5" />
      {name}
      <Badge
        variant="outline"
        className="h-4 px-1.5 font-mono text-[10px] font-normal tracking-normal text-muted-foreground"
      >
        alpha
      </Badge>
    </Router.Link>
  );
}
