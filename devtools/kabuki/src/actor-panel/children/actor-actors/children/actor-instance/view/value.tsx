import { ChevronRightIcon } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

const OPEN_DEPTH = 2;

const KEYS = 'grid grid-cols-[minmax(5rem,max-content)_minmax(0,1fr)] gap-x-4';

type Entries = ReadonlyArray<readonly [string, unknown]>;

const isBranch = (value: unknown): value is object =>
  value !== null && typeof value === 'object';

const entriesIn = (value: object): Entries =>
  Array.isArray(value)
    ? value.map((one, at) => [String(at), one] as const)
    : Object.entries(value);

function Leaf({ value }: { readonly value: unknown }) {
  if (typeof value === 'string')
    return <span className="text-linked">{JSON.stringify(value)}</span>;
  if (typeof value === 'number')
    return <span className="text-located tabular-nums">{value}</span>;
  if (typeof value === 'boolean')
    return <span className="text-changed">{String(value)}</span>;
  if (isBranch(value))
    return (
      <span className="text-muted-foreground">
        {Array.isArray(value) ? '[]' : '{}'}
      </span>
    );
  return <span className="text-muted-foreground">{String(value)}</span>;
}

function Field({
  name,
  value,
  depth,
}: {
  readonly name: string;
  readonly value: unknown;
  readonly depth: number;
}) {
  const entries = isBranch(value) ? entriesIn(value) : [];
  const [open, setOpen] = useState(depth < OPEN_DEPTH);
  const top = depth === 0;
  const line = cn(
    'col-span-full grid grid-cols-subgrid items-baseline',
    top ? 'min-h-row px-4 py-2' : 'min-h-7 py-1',
  );
  if (entries.length === 0)
    return (
      <div className={line}>
        <dt className="font-sans wrap-anywhere text-muted-foreground">
          {name}
        </dt>
        <dd className="wrap-anywhere">
          <Leaf value={value} />
        </dd>
      </div>
    );
  const many = Array.isArray(value);
  return (
    <div className={line}>
      <dt>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="-ms-1 flex touch-manipulation items-center gap-0.5 text-left rounded-inset font-sans text-muted-foreground outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring pointer-fine:hover:text-foreground"
        >
          <ChevronRightIcon
            aria-hidden
            className={cn(
              'size-3.5 shrink-0 transition-transform duration-150 ease-out motion-reduce:transition-none',
              open && 'rotate-90',
            )}
          />
          <span className="wrap-anywhere">{name}</span>
        </button>
      </dt>
      <dd className="text-muted-foreground tabular-nums">
        {many ? `[${entries.length}]` : `{${entries.length}}`}
      </dd>
      {open && (
        <dl
          className={cn(
            KEYS,
            'col-span-full mt-1 ms-1.5 border-s border-border ps-3',
          )}
        >
          {entries.map(([key, one]) => (
            <Field key={key} name={key} value={one} depth={depth + 1} />
          ))}
        </dl>
      )}
    </div>
  );
}

export function Value({ value }: { readonly value: unknown }) {
  const entries = isBranch(value) ? entriesIn(value) : [];
  if (entries.length === 0)
    return (
      <p className="px-4 py-2">
        <Leaf value={value} />
      </p>
    );
  return (
    <dl className={cn(KEYS, 'divide-y divide-border')}>
      {entries.map(([key, one]) => (
        <Field key={key} name={key} value={one} depth={0} />
      ))}
    </dl>
  );
}
