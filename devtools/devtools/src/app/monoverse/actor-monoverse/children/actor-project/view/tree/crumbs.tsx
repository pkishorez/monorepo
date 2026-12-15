import { useLayoutEffect, useRef } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  PackageIcon,
} from 'lucide-react';

import { isStill } from '../../../../view/shared/index.js';
import { nameOf, type Crumb } from '../../logic/shared/index.js';

export function Crumbs({
  project,
  crumbs,
  folding,
  onChoose,
  onFold,
}: {
  readonly project: string;
  readonly crumbs: ReadonlyArray<Crumb>;
  readonly folding: 'fold' | 'open' | null;
  readonly onChoose: (path: string) => void;
  readonly onFold: () => void;
}) {
  const row = useRef<HTMLElement>(null);
  const last = crumbs.at(-1)?.path;
  useLayoutEffect(() => {
    row.current?.scrollTo({
      left: row.current.scrollWidth,
      behavior: isStill() ? 'instant' : 'smooth',
    });
  }, [last]);
  const foldLabel =
    folding === 'open' ? 'Open every folder here' : 'Fold every folder here';
  return (
    <div className="flex h-11 shrink-0 items-center pr-1 pointer-fine:h-9">
      <nav
        ref={row}
        aria-label="Where you are"
        className="flex h-full min-w-0 flex-1 [scrollbar-width:none] items-center overflow-x-auto overscroll-x-contain [mask-image:linear-gradient(to_right,transparent,black_0.75rem,black_calc(100%-0.75rem),transparent)] px-2.5"
      >
        {crumbs.map(({ path, package: isPackage }, index) => {
          const here = path === last;
          return (
            <span key={path} className="flex h-full shrink-0 items-center">
              {index === 0 ? null : (
                <ChevronRightIcon
                  aria-hidden
                  className="size-3 text-muted-foreground/60"
                />
              )}
              <button
                type="button"
                aria-current={here ? 'location' : undefined}
                className={cn(
                  'focus-ring flex h-full items-center gap-1 rounded-control px-1.5 text-caption whitespace-nowrap',
                  here
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
                onClick={() => onChoose(path)}
              >
                {isPackage ? (
                  <PackageIcon aria-hidden className="size-3.5" />
                ) : null}
                {path === '' ? project : nameOf(path)}
              </button>
            </span>
          );
        })}
      </nav>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={foldLabel}
        title={foldLabel}
        disabled={folding === null}
        onClick={onFold}
      >
        {folding === 'open' ? <ChevronsUpDownIcon /> : <ChevronsDownUpIcon />}
      </Button>
    </div>
  );
}
