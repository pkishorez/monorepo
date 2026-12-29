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
      <CollapsibleTrigger className="tabular-nums">
        {steps.length === 1 ? '1 step' : `${steps.length} steps`}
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
