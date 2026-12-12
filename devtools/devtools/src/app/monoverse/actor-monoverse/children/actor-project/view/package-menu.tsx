import { useState } from 'react';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '@kestack/web-platform/ui/components/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import { cn } from '@kestack/web-platform/ui/foundations';
import { BoxIcon, CheckIcon, LayersIcon } from 'lucide-react';

import type { Check } from '../logic/shared/index.js';
import { CrumbLabel, crumbTrigger } from './crumb.js';
import { CheckMark, usePhone } from './shared/index.js';

export interface PackageChoice {
  readonly name: string;
  readonly path: string;
  readonly version?: string | undefined;
  readonly check?: Check | undefined;
}

export interface PackageChange {
  readonly count: number;
  readonly status: 'added' | 'modified' | 'deleted';
}

export interface PackageChanges {
  readonly of: ReadonlyMap<string, PackageChange>;
  readonly unchanged: 'show' | 'dim' | 'hide';
}

const tone: Record<PackageChange['status'], string> = {
  added: 'text-added',
  modified: 'text-changed',
  deleted: 'text-removed',
};

const all = '\u0000all';

export function PackageMenu({
  packages,
  current,
  changes,
  onChoose,
}: {
  packages: ReadonlyArray<PackageChoice>;
  changes: PackageChanges | null;
  current: string | null;
  onChoose: (path: string | null) => void;
}) {
  const phone = usePhone();
  const [open, setOpen] = useState(false);
  const shown = packages.find((one) => one.path === current);
  const label = shown?.name ?? 'All packages';
  const choose = (path: string | null) => {
    setOpen(false);
    if (path !== current) onChoose(path);
  };
  const trigger = {
    'aria-label': `Package: ${label}`,
    title:
      shown === undefined
        ? 'Go to a package'
        : `${shown.path}: go to another package`,
    className: cn(crumbTrigger, 'max-w-72'),
    children: (
      <CrumbLabel icon={current === null ? LayersIcon : BoxIcon}>
        {label}
      </CrumbLabel>
    ),
  };
  const list = (
    <PackageList
      packages={packages}
      current={current}
      changes={changes}
      onChoose={choose}
    />
  );

  if (phone)
    return (
      <>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          {...trigger}
        />
        <CommandDialog open={open} onOpenChange={setOpen} title="Packages">
          {list}
        </CommandDialog>
      </>
    );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger {...trigger} />
      <PopoverContent align="start" className="w-80 p-0">
        {list}
      </PopoverContent>
    </Popover>
  );
}

export function orderPackages(
  packages: ReadonlyArray<PackageChoice>,
  current: string | null,
  changes: PackageChanges | null,
): {
  readonly changed: ReadonlyArray<PackageChoice>;
  readonly rest: ReadonlyArray<PackageChoice>;
} {
  const sorted = [...packages].sort((a, b) => a.name.localeCompare(b.name));
  if (changes === null) return { changed: [], rest: sorted };
  return {
    changed: sorted.filter((one) => changes.of.has(one.path)),
    rest: sorted.filter(
      (one) =>
        !changes.of.has(one.path) &&
        (changes.unchanged !== 'hide' || one.path === current),
    ),
  };
}

function PackageList({
  packages,
  current,
  changes,
  onChoose,
}: {
  packages: ReadonlyArray<PackageChoice>;
  current: string | null;
  changes: PackageChanges | null;
  onChoose: (path: string | null) => void;
}) {
  const { changed, rest } = orderPackages(packages, current, changes);
  const item = (one: PackageChoice, quiet: boolean) => {
    const change = changes?.of.get(one.path);
    return (
      <CommandItem
        key={one.path}
        value={one.path}
        label={one.path}
        keywords={[one.name]}
        onSelect={() => onChoose(one.path)}
      >
        <span
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2 py-1',
            quiet && 'opacity-50 in-data-highlighted:opacity-100',
          )}
        >
          <BoxIcon
            className={cn(
              'size-4',
              change === undefined
                ? 'text-muted-foreground'
                : tone[change.status],
            )}
          />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate">
              {one.name}
              {one.version === undefined ? null : (
                <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">
                  {one.version}
                </span>
              )}
            </span>
            <span className="truncate font-mono text-[11px] text-muted-foreground">
              {one.path}
            </span>
          </span>
          <CheckMark check={one.check} />
          {change === undefined ? null : (
            <span
              title={`${change.count} ${change.count === 1 ? 'file' : 'files'} changed`}
              className={cn(
                'shrink-0 text-xs tabular-nums',
                tone[change.status],
              )}
            >
              {change.count}
            </span>
          )}
        </span>
        <Checked on={one.path === current} />
      </CommandItem>
    );
  };
  return (
    <Command loop defaultValue={current ?? all}>
      <CommandInput placeholder="Find a package…" aria-label="Find a package" />
      <CommandEmpty>No package matches.</CommandEmpty>
      <CommandList>
        <CommandGroup>
          <CommandItem
            value={all}
            label="All packages"
            keywords={['monorepo']}
            onSelect={() => onChoose(null)}
          >
            <LayersIcon className="text-muted-foreground" />
            <span className="flex-1">All packages</span>
            <span className="text-xs text-muted-foreground tabular-nums">
              {packages.length}
            </span>
            <Checked on={current === null} />
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        {changes === null ? (
          <CommandGroup>{rest.map((one) => item(one, false))}</CommandGroup>
        ) : (
          <>
            {changed.length === 0 ? null : (
              <CommandGroup>
                <CommandGroupLabel>
                  Changed · {changed.length}
                </CommandGroupLabel>
                {changed.map((one) => item(one, false))}
              </CommandGroup>
            )}
            {rest.length === 0 ? null : (
              <CommandGroup>
                <CommandGroupLabel>
                  {changed.length === 0 ? 'No package changed' : 'Unchanged'}
                </CommandGroupLabel>
                {rest.map((one) => item(one, changes.unchanged === 'dim'))}
              </CommandGroup>
            )}
          </>
        )}
      </CommandList>
    </Command>
  );
}

function Checked({ on }: { on: boolean }) {
  return <CheckIcon aria-hidden className={on ? undefined : 'invisible'} />;
}
