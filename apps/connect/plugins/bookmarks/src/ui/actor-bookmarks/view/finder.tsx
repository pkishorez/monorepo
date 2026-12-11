import { HashIcon, SearchIcon, XIcon } from 'lucide-react';
import {
  Input,
  InputClear,
  InputGroup,
} from '@kestack/web-platform/ui/components/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import type { Filter } from '../logic/shared/index.ts';

const FILTERS: ReadonlyArray<{
  readonly value: Filter;
  readonly label: string;
}> = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'videos', label: 'Videos' },
];

const isFilter = (value: string): value is Filter =>
  FILTERS.some((filter) => filter.value === value);

export function Finder({
  query,
  filter,
  unread,
  tag,
  onSearch,
  onFilter,
  onTag,
}: {
  readonly query: string;
  readonly filter: Filter;
  readonly unread: number;
  readonly tag: string | null;
  readonly onSearch: (text: string) => void;
  readonly onFilter: (filter: Filter) => void;
  readonly onTag: (tag: string | null) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <InputGroup>
        <SearchIcon aria-hidden="true" />
        <Input
          type="search"
          aria-label="Search bookmarks"
          placeholder="Search"
          value={query}
          onValueChange={onSearch}
          autoComplete="off"
          enterKeyHint="search"
        />
        <InputClear aria-label="Clear search" />
      </InputGroup>
      <div className="flex min-w-0 items-center gap-2">
        <SegmentedControl
          aria-label="Show"
          size="sm"
          value={filter}
          onValueChange={(next) => {
            if (next !== null && isFilter(next)) onFilter(next);
          }}
          className="shrink-0"
        >
          {FILTERS.map(({ value, label }) => (
            <SegmentedControlItem
              key={value}
              value={value}
              className="flex-auto"
            >
              {label}
              {value === 'unread' && unread > 0 && (
                <span className="tabular-nums opacity-60">{unread}</span>
              )}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        {tag !== null && (
          <button
            type="button"
            aria-label={`Showing tag ${tag}. Show every tag`}
            onClick={() => onTag(null)}
            className="inline-flex h-8 min-w-0 items-center gap-1 rounded-full bg-foreground/[0.07] pr-2 pl-2.5 text-caption text-foreground outline-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-colors duration-150 ease-out hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/10"
          >
            <HashIcon
              aria-hidden
              className="size-3 shrink-0 text-muted-foreground"
            />
            <span className="truncate">{tag}</span>
            <XIcon
              aria-hidden
              className="size-3.5 shrink-0 text-muted-foreground"
            />
          </button>
        )}
      </div>
    </div>
  );
}
