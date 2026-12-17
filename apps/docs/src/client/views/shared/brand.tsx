import { Mark } from '@kestack/brand/react';
import { Router } from '@kestack/kabuki/react/routing';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { packageOf } from '../../../content/index.ts';
import type { Package } from '../../../content/index.ts';
import { routes } from '../../../routes.ts';
import { inPackage, packageRoute, slugAt } from './package-link.tsx';

export function StackBrand() {
  return (
    <Router.Link
      to={routes.Home()}
      className="flex shrink-0 items-center gap-2 text-sm font-semibold"
    >
      <Mark id="stack" className="size-5" />
      stack
    </Router.Link>
  );
}

export function PackageMark({
  id,
  className,
  bare,
}: {
  readonly id: Package['id'];
  readonly className?: string;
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

export function PackageBrand({ id }: { readonly id: Package['id'] }) {
  const { route } = Router.useRouter<typeof routes>();
  const atLanding = inPackage(route, id) && slugAt(route) === undefined;
  const { name } = packageOf(id);
  return (
    <Router.Link
      to={atLanding ? routes.Home() : packageRoute(id)}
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
