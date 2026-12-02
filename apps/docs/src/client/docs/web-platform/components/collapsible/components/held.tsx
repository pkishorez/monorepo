import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  createCollapsibleController,
} from '@kestack/web-platform/ui/components/collapsible';
import { Card, Cards } from '../../../shared/panel/index.ts';

/*
 * Collapsibles the app holds: several opened and closed together from
 * their own state, and one opened by a button elsewhere through a
 * controller.
 */

const RUNS = [
  { name: 'Build', output: 'Built 42 files in 1.2s.' },
  { name: 'Tests', output: '128 passed, 3 skipped.' },
];

export function Held() {
  const [open, setOpen] = useState<ReadonlyArray<string>>([]);
  const [details] = useState(() => createCollapsibleController());
  const all = open.length === RUNS.length;
  return (
    <Cards>
      <Card
        title="Open when the app says"
        about="Open one, or all of them at once. The app holds which are open."
        code="<Collapsible open={open} onOpenChange={setOpen}>"
      >
        <div className="flex w-full flex-col items-start gap-2">
          <Button
            variant="quiet"
            size="xs"
            flush="start"
            onClick={() => setOpen(all ? [] : RUNS.map((run) => run.name))}
          >
            {all ? 'Close all' : 'Open all'}
          </Button>
          {RUNS.map((run) => (
            <Collapsible
              key={run.name}
              open={open.includes(run.name)}
              onOpenChange={(next) =>
                setOpen(
                  next
                    ? [...open, run.name]
                    : open.filter((name) => name !== run.name),
                )
              }
            >
              <CollapsibleTrigger>{run.name}</CollapsibleTrigger>
              <CollapsiblePanel>
                <p className="ps-5 pt-1 text-caption text-muted-foreground">
                  {run.output}
                </p>
              </CollapsiblePanel>
            </Collapsible>
          ))}
        </div>
      </Card>
      <Card
        title="Opened from elsewhere"
        about="Press Why? The answer's details open, and focus moves to their line."
        code="const details = createCollapsibleController()"
      >
        <div className="flex w-full flex-col items-start gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              details.open();
              details.focus();
            }}
          >
            Why?
          </Button>
          <Collapsible controller={details}>
            <CollapsibleTrigger>Details</CollapsibleTrigger>
            <CollapsiblePanel>
              <p className="pt-2 text-body">
                The cache was cold, so the first build took longer.
              </p>
            </CollapsiblePanel>
          </Collapsible>
        </div>
      </Card>
    </Cards>
  );
}
