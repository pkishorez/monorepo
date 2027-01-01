import { CheckIcon, XIcon } from 'lucide-react';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FlowMark, FlowRow } from '../shape.ts';

function Mark({ mark }: { readonly mark: FlowMark }) {
  switch (mark) {
    case 'Checking':
      return <Spinner label="Running" />;
    case 'Passed':
      return (
        <CheckIcon
          aria-label="Passed"
          className="size-4 text-muted-foreground"
        />
      );
    case 'Failed':
      return <XIcon aria-label="Failed" className="size-4 text-destructive" />;
    case 'None':
      return null;
  }
}

export function FlowLine({
  row: { name, starts, why, mark },
  isQuiet = false,
}: {
  readonly row: Pick<FlowRow, 'name' | 'starts' | 'why' | 'mark'>;
  readonly isQuiet?: boolean;
}) {
  return (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'text-control text-pretty',
            isQuiet && 'text-muted-foreground',
          )}
        >
          {name}
        </span>
        {why !== null ? (
          <span className="line-clamp-3 text-caption wrap-anywhere text-destructive">
            {why}
          </span>
        ) : (
          starts !== null && (
            <span className="truncate text-caption text-muted-foreground">
              {starts}
            </span>
          )
        )}
      </span>
      <Mark mark={mark} />
    </>
  );
}
