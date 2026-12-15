import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { ChevronDownIcon } from 'lucide-react';

import { uncommittedBase } from '../../../../../server/rpc/git/contract/index.js';

export const baseLabel = (base: string): string =>
  base === uncommittedBase ? 'last commit' : base;

export function ComparedBar({
  base,
  looking,
  onChoose,
}: {
  readonly looking: boolean;
  readonly base: string | null;
  readonly onChoose: () => void;
}) {
  return (
    <div className="shrink-0 border-t-(length:--hairline) border-border px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))]">
      <button
        type="button"
        className="focus-ring flex h-11 w-full items-center justify-center gap-1 rounded-control px-2 text-caption text-muted-foreground hover:bg-foreground/4 pointer-fine:h-8"
        onClick={onChoose}
      >
        {base === null ? (
          looking ? (
            'Looking for changes…'
          ) : (
            'Choose what to compare with'
          )
        ) : (
          <>
            Compared with
            <span className="min-w-0 truncate text-foreground">
              {baseLabel(base)}
            </span>
          </>
        )}
        <ChevronDownIcon aria-hidden className="size-3.5 shrink-0" />
      </button>
    </div>
  );
}

export function Nothing({
  title,
  children,
  action,
}: {
  readonly title: string;
  readonly children: ReactNode;
  readonly action?: { readonly label: string; readonly go: () => void };
}) {
  return (
    <div className="grid h-full place-items-center p-6">
      <Empty>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
        {action === undefined ? null : (
          <EmptyActions>
            <Button variant="secondary" onClick={action.go}>
              {action.label}
            </Button>
          </EmptyActions>
        )}
      </Empty>
    </div>
  );
}
