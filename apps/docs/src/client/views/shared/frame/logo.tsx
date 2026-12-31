import { Router } from '@kestack/kabuki/react/routing';
import { Mark } from '@kestack/brand/react';
import { routes } from '../../../../routes.ts';

export function Logo() {
  return (
    <Router.Link
      to={routes.Factory()}
      aria-label="ke stack, home"
      className="inline-flex h-11 items-center gap-2 rounded-control text-bar font-semibold"
    >
      <Mark id="stack" className="size-6" />
      stack
    </Router.Link>
  );
}
