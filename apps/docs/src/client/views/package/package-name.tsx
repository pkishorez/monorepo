import { Mark } from '@kestack/brand/react';
import { PACKAGES } from '../shared/packages/index.ts';

export function PackageName({ name }: { readonly name: string }) {
  const shown = PACKAGES.find((one) => one.name === name);
  return (
    <span className="flex items-center gap-2.5">
      {shown && <Mark id={shown.name} className="size-6 shrink-0" />}
      {name}
    </span>
  );
}
