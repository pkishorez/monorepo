import {
  EllipsisIcon,
  MonitorIcon,
  PencilIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { computerOf, type Show, UNSORTED } from '../logic/shared/index.ts';
import type { Self } from './props.ts';

const ALL = ':all';

function ComputerFilter({ self }: { readonly self: Self }) {
  const { props, send } = self;
  const chosen = computerOf(self);
  if (props.computers.length < 2) return null;
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant={chosen === null ? 'ghost' : 'secondary'}
            size="icon"
            aria-label={`Show from: ${chosen?.name ?? 'all Computers'}`}
          />
        }
      >
        <MonitorIcon aria-hidden />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuRadioGroup
          aria-label="Show from"
          value={chosen?.id ?? ALL}
          onValueChange={(value: string) =>
            send({
              _tag: 'ComputerPicked',
              computer: value === ALL ? null : value,
            })
          }
        >
          <MenuRadioItem value={ALL}>All Computers</MenuRadioItem>
          {props.computers.map(({ id, name, reachable }) => (
            <MenuRadioItem key={id} value={id}>
              {reachable ? name : `${name}, away`}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

function FolderMenu({
  self,
  folder,
}: {
  readonly self: Self;
  readonly folder: string;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="More for this folder"
          />
        }
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuItem onClick={() => self.send({ _tag: 'RenameOpened', folder })}>
          <PencilIcon aria-hidden /> Rename
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function Tools({ self }: { readonly self: Self }) {
  const { query, place } = self.model;
  const open = query !== null;
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label={open ? 'Close search' : 'Search'}
        onClick={() => self.send({ _tag: 'Searched', query: open ? null : '' })}
      >
        {open ? <XIcon aria-hidden /> : <SearchIcon aria-hidden />}
      </Button>
      <ComputerFilter self={self} />
      {place !== null && place !== UNSORTED && (
        <FolderMenu self={self} folder={place} />
      )}
    </>
  );
}

export function SearchField({ self }: { readonly self: Self }) {
  const { query } = self.model;
  if (query === null) return null;
  return (
    <div className="pb-3">
      <Input
        autoFocus
        type="search"
        autoComplete="off"
        aria-label="Search the library"
        placeholder="Search titles, sites and folders"
        enterKeyHint="search"
        value={query}
        onChange={(event) =>
          self.send({ _tag: 'Searched', query: event.currentTarget.value })
        }
      />
    </div>
  );
}

export function OnlyFrom({ self }: { readonly self: Self }) {
  const chosen = computerOf(self);
  if (chosen === null) return null;
  return (
    <p className="flex min-h-9 items-center gap-1 text-caption text-muted-foreground">
      <span className="min-w-0 truncate">Only from {chosen.name}</span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => self.send({ _tag: 'ComputerPicked', computer: null })}
      >
        Show all
      </Button>
    </p>
  );
}

export function KindSwitch({ self }: { readonly self: Self }) {
  return (
    <SegmentedControl<Show>
      size="sm"
      aria-label="What to show"
      className="mb-1 w-full max-w-80 shrink-0"
      value={self.model.show}
      onValueChange={(show) => {
        if (show !== null) self.send({ _tag: 'ShowPicked', show });
      }}
    >
      <SegmentedControlItem value="all">All</SegmentedControlItem>
      <SegmentedControlItem value="video">Videos</SegmentedControlItem>
      <SegmentedControlItem value="bookmark">Bookmarks</SegmentedControlItem>
    </SegmentedControl>
  );
}
