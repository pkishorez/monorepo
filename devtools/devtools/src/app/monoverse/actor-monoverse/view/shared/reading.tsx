import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';

import { byTouch } from './stack/index.js';

const rows = [
  { depth: 0, name: 'w-16' },
  { depth: 1, name: 'w-24' },
  { depth: 1, name: 'w-28' },
  { depth: 2, name: 'w-20' },
  { depth: 2, name: 'w-32' },
  { depth: 1, name: 'w-14' },
  { depth: 0, name: 'w-24' },
  { depth: 1, name: 'w-28' },
  { depth: 1, name: 'w-20' },
  { depth: 0, name: 'w-24' },
  { depth: 0, name: 'w-32' },
];

const FADES = '[mask-image:linear-gradient(to_bottom,black_45%,transparent)]';

export function ReadingTree({ what }: { readonly what: string }) {
  return (
    <div className="h-full overflow-hidden pt-2 pr-4 pl-3">
      <p role="status" className="sr-only">
        {what}
      </p>
      <div aria-hidden className={FADES}>
        {rows.map(({ depth, name }, index) => (
          <div
            key={index}
            className={cn(
              'flex items-center gap-2.5',
              byTouch ? 'h-11' : 'h-7',
            )}
            style={{ paddingLeft: 8 + depth * 16 }}
          >
            <Skeleton className="size-4 shrink-0 rounded-sm" />
            <Skeleton className={`h-2.5 rounded-full ${name}`} />
          </div>
        ))}
      </div>
    </div>
  );
}

const lines = ['w-40', 'w-56', 'w-0', 'w-32', 'w-64', 'w-48', 'w-52', 'w-24'];

export function ReadingLines({ what }: { readonly what: string }) {
  return (
    <div className="h-full overflow-hidden p-4">
      <p role="status" className="sr-only">
        {what}
      </p>
      <div aria-hidden className={cn('flex flex-col gap-3', FADES)}>
        {lines.map((line, index) => (
          <div key={index} className="flex h-3 items-center gap-4">
            <Skeleton className="h-2 w-4 rounded-full" />
            <Skeleton className={`h-2.5 rounded-full ${line}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
