import { useRef, useState } from 'react';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ClockIcon,
  LayersIcon,
  PlusIcon,
  XIcon,
} from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@kestack/web-platform/ui/components/command';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  formatServiceName,
  GROUP_BY_TRACE_NAME,
  NO_ROOT_SERVICE,
  SERVICE_ATTR_KEY,
  type AttributeFilter,
  type Filters,
} from '../logic/shared/index.js';
import { serviceColor } from './service-color.js';

interface ControlsProps {
  filters: Filters;
  onFiltersChange: (next: Filters) => void;
  attributeKeys: string[];
  getAttributeValues: (key: string) => string[];
}

export function FilterControls({
  filters,
  onFiltersChange,
  attributeKeys,
  getAttributeValues,
}: ControlsProps) {
  function addFilter(key: string, value: string) {
    const exists = filters.attributeFilters.some(
      (f) => f.key === key && f.value === value,
    );
    if (exists) return;
    onFiltersChange({
      ...filters,
      attributeFilters: [
        ...filters.attributeFilters,
        { id: crypto.randomUUID(), key, value },
      ],
    });
  }

  function toggleSinceNow() {
    onFiltersChange({
      ...filters,
      sinceNow: filters.sinceNow === null ? Date.now() : null,
    });
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <AddFilterPicker
        attributeKeys={attributeKeys}
        getAttributeValues={getAttributeValues}
        onAdd={addFilter}
      />
      <Button
        variant={filters.sinceNow !== null ? 'primary' : 'secondary'}
        size="xs"
        aria-pressed={filters.sinceNow !== null}
        onClick={toggleSinceNow}
      >
        <ClockIcon />
        Since now
      </Button>
    </div>
  );
}

interface PillsProps {
  filters: Filters;
  onFiltersChange: (next: Filters) => void;
}

export function FilterPills({ filters, onFiltersChange }: PillsProps) {
  const nonServicePills = filters.attributeFilters.filter(
    (f) => f.key !== SERVICE_ATTR_KEY,
  );

  if (nonServicePills.length === 0 && filters.sinceNow === null) {
    return null;
  }

  function removeFilter(id: string) {
    onFiltersChange({
      ...filters,
      attributeFilters: filters.attributeFilters.filter((f) => f.id !== id),
    });
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {nonServicePills.map((f) => (
        <FilterPill key={f.id} filter={f} onRemove={() => removeFilter(f.id)} />
      ))}
      {filters.sinceNow !== null && (
        <SinceNowPill
          ts={filters.sinceNow}
          onRemove={() => onFiltersChange({ ...filters, sinceNow: null })}
        />
      )}
    </div>
  );
}

function FilterPill({
  filter,
  onRemove,
}: {
  filter: AttributeFilter;
  onRemove: () => void;
}) {
  const isService = filter.key === SERVICE_ATTR_KEY;
  const color =
    isService && filter.value !== NO_ROOT_SERVICE
      ? serviceColor(filter.value)
      : null;
  const keyLabel = isService ? 'service' : filter.key;
  const valueLabel = isService ? formatServiceName(filter.value) : filter.value;

  return (
    <span
      className={cn(
        'group/pill inline-flex h-6 max-w-full min-w-0 items-center rounded-md text-xs',
        'bg-muted/60 ring-1 ring-inset ring-border/60',
      )}
    >
      <span className="flex min-w-0 max-w-[45%] items-center gap-1.5 pl-2 pr-1.5 text-muted-foreground">
        {color && <span className={cn('size-1.5 rounded-full', color.dot)} />}
        <span className="truncate font-mono">{keyLabel}</span>
      </span>
      <span className="shrink-0 text-muted-foreground/40">:</span>
      <span className="min-w-0 flex-1 truncate px-1.5 font-mono text-foreground">
        {valueLabel}
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${keyLabel} ${filter.value}`}
        className={cn(
          'mr-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm',
          'text-muted-foreground/60 transition-colors',
          'hover:bg-muted hover:text-foreground',
        )}
      >
        <XIcon className="size-3" />
      </button>
    </span>
  );
}

function SinceNowPill({ ts, onRemove }: { ts: number; onRemove: () => void }) {
  return (
    <span
      className={cn(
        'group/pill inline-flex h-6 items-center rounded-md text-xs',
        'bg-muted/60 ring-1 ring-inset ring-border/60',
      )}
    >
      <span className="flex items-center gap-1.5 pl-2 pr-1.5 text-muted-foreground">
        <ClockIcon className="size-3" />
        <span className="font-mono">since</span>
      </span>
      <span className="text-muted-foreground/40">:</span>
      <span className="px-1.5 font-mono text-foreground">
        {new Date(ts).toLocaleTimeString()}
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove since-now filter"
        className="mr-0.5 flex size-4 items-center justify-center rounded-sm text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground"
      >
        <XIcon className="size-3" />
      </button>
    </span>
  );
}

function AddFilterPicker({
  attributeKeys,
  getAttributeValues,
  onAdd,
}: {
  attributeKeys: string[];
  getAttributeValues: (key: string) => string[];
  onAdd: (key: string, value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<
    { kind: 'key' } | { kind: 'value'; key: string }
  >({
    kind: 'key',
  });
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const stageRef = useRef(stage);
  stageRef.current = stage;

  function closePopover() {
    setOpen(false);
    setStage({ kind: 'key' });
    setQuery('');
  }

  function handleOpenChange(
    next: boolean,
    details: { reason: string; cancel: () => void },
  ) {
    const isEscape =
      details.reason === 'escape-key' || details.reason === 'close-watcher';
    if (!next && isEscape && stageRef.current.kind === 'value') {
      details.cancel();
      goBack();
      return;
    }
    if (next) {
      setOpen(true);
    } else {
      closePopover();
    }
  }

  function pickKey(key: string) {
    setStage({ kind: 'value', key });
    setQuery('');
    queueMicrotask(() => inputRef.current?.focus());
  }

  function pickValue(value: string) {
    if (stage.kind !== 'value') return;
    onAdd(stage.key, value);
    closePopover();
  }

  function goBack() {
    setStage({ kind: 'key' });
    setQuery('');
    queueMicrotask(() => inputRef.current?.focus());
  }

  const hasService = attributeKeys.includes(SERVICE_ATTR_KEY);
  const orderedKeys = hasService
    ? [SERVICE_ATTR_KEY, ...attributeKeys.filter((k) => k !== SERVICE_ATTR_KEY)]
    : attributeKeys;

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button variant="secondary" size="xs">
            <PlusIcon />
            Filter
          </Button>
        }
      />
      <PopoverContent align="start" className="p-0">
        <PopoverTitle className="sr-only">Add a filter</PopoverTitle>
        <Command query={query} onQueryChange={setQuery}>
          {stage.kind === 'value' && (
            <div className="flex items-center gap-1 border-b border-border/40 px-2 py-1.5">
              <Button
                variant="ghost"
                size="icon-xs"
                onClick={goBack}
                aria-label="Back"
              >
                <ChevronLeftIcon />
              </Button>
              <span className="font-mono text-xs text-muted-foreground">
                {stage.key === SERVICE_ATTR_KEY ? 'service' : stage.key}
              </span>
            </div>
          )}
          <CommandInput
            ref={inputRef}
            aria-label={stage.kind === 'key' ? 'Filter by' : 'Search values'}
            placeholder={
              stage.kind === 'key' ? 'Filter by...' : 'Search values...'
            }
            autoFocus
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                if (stageRef.current.kind === 'value') {
                  e.preventDefault();
                  e.stopPropagation();
                  goBack();
                } else {
                  e.preventDefault();
                  e.stopPropagation();
                  closePopover();
                }
              }
            }}
          />
          <CommandEmpty>
            {stage.kind === 'key' ? 'No attributes.' : 'No values.'}
          </CommandEmpty>
          <CommandList>
            {stage.kind === 'key' ? (
              <>
                <CommandGroup>
                  {orderedKeys.map((k) => (
                    <CommandItem
                      key={k}
                      value={k}
                      label={k}
                      onSelect={() => pickKey(k)}
                    >
                      <span className="font-mono text-xs">
                        {k === SERVICE_ATTR_KEY ? 'service' : k}
                      </span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            ) : (
              <>
                <CommandGroup>
                  {getAttributeValues(stage.key).map((v) => (
                    <CommandItem
                      key={v}
                      value={v}
                      label={v}
                      onSelect={() => pickValue(v)}
                    >
                      <span className="font-mono text-xs">{v}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

interface GroupByControlProps {
  value: string | null;
  onChange: (next: string | null) => void;
  attributeKeys: string[];
}

export function GroupByControl({
  value,
  onChange,
  attributeKeys,
}: GroupByControlProps) {
  const [open, setOpen] = useState(false);

  function pick(next: string | null) {
    onChange(next);
    setOpen(false);
  }

  return (
    <div className="min-w-0 flex-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          render={
            <Button
              variant="secondary"
              size="xs"
              aria-label={
                value === null
                  ? 'Choose trace grouping'
                  : `Grouped by ${labelFor(value)}`
              }
              className="w-full min-w-0"
            >
              <LayersIcon />
              <span className="min-w-0 flex-1 truncate text-left">
                {value === null ? 'Group' : `Group: ${labelFor(value)}`}
              </span>
              <ChevronDownIcon />
            </Button>
          }
        />
        <PopoverContent align="start" className="p-0">
          <PopoverTitle className="sr-only">Group traces</PopoverTitle>
          <Command>
            <CommandInput
              aria-label="Group by"
              placeholder="Group by..."
              autoFocus
            />
            <CommandEmpty>No attributes.</CommandEmpty>
            <CommandList>
              <CommandGroup>
                <CommandItem
                  value="no grouping"
                  label="no grouping"
                  onSelect={() => pick(null)}
                >
                  <span className="flex-1 text-xs">No grouping</span>
                  {value === null && (
                    <CheckIcon className="text-muted-foreground" />
                  )}
                </CommandItem>
                <CommandItem
                  value="trace name"
                  label="trace name"
                  onSelect={() => pick(GROUP_BY_TRACE_NAME)}
                >
                  <span className="flex-1 font-mono text-xs">Trace name</span>
                  {value === GROUP_BY_TRACE_NAME && (
                    <CheckIcon className="text-muted-foreground" />
                  )}
                </CommandItem>
                {attributeKeys.map((k) => (
                  <CommandItem
                    key={k}
                    value={k}
                    label={k}
                    onSelect={() => pick(k)}
                  >
                    <span className="flex-1 truncate font-mono text-xs">
                      {k}
                    </span>
                    {value === k && (
                      <CheckIcon className="text-muted-foreground" />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function labelFor(key: string | null): string {
  if (key === null) return 'Off';
  if (key === GROUP_BY_TRACE_NAME) return 'Trace name';
  return key;
}
