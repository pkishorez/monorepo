import { ChevronRightIcon } from 'lucide-react';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import type { Line } from '../shared/index.ts';

export function Steps({
  steps,
}: {
  readonly steps: Extract<Line, { readonly kind: 'Steps' }>['steps'];
}) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group -my-2.5 flex min-h-11 touch-manipulation items-center gap-1 text-label text-muted-foreground tabular-nums transition-colors duration-150 ease-out hover:text-foreground pointer-fine:-my-1.5 pointer-fine:min-h-9">
        {steps.length === 1 ? '1 step' : `${steps.length} steps`}
        <ChevronRightIcon
          aria-hidden
          className="size-3.5 transition-transform duration-150 ease-out group-aria-expanded:rotate-90 motion-reduce:transition-none"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <ol className="flex flex-col gap-1.5 border-l-(length:--hairline) border-border py-1 pl-3 text-label text-muted-foreground">
          {steps.map(({ id, title, isFailed }) => (
            <li key={id} className="wrap-anywhere">
              {title}
              {isFailed && (
                <span className="text-destructive"> · didn’t work</span>
              )}
            </li>
          ))}
        </ol>
      </CollapsiblePanel>
    </Collapsible>
  );
}
