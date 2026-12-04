import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { LayoutGridIcon, ListIcon } from 'lucide-react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * A segmented control at each size: a view switcher of icons, and the
 * small controls a picker shows under its list.
 */

export function Examples() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        <article className="flex flex-col gap-3 rounded-xl border border-border p-4">
          <div className="flex h-28 items-center justify-center rounded-lg bg-muted/50">
            <SegmentedControl aria-label="View" defaultValue="list">
              <SegmentedControlItem value="list" aria-label="List">
                <ListIcon aria-hidden />
              </SegmentedControlItem>
              <SegmentedControlItem value="grid" aria-label="Grid">
                <LayoutGridIcon aria-hidden />
              </SegmentedControlItem>
            </SegmentedControl>
          </div>
          <div className="space-y-1">
            <h4 className="text-label">Default</h4>
            <p className="text-caption text-muted-foreground">
              As tall as a field. Icons alone each take an aria-label.
            </p>
          </div>
        </article>
        <article className="flex flex-col gap-3 rounded-xl border border-border p-4">
          <div className="flex h-28 flex-col items-center justify-center gap-2 rounded-lg bg-muted/50">
            <SegmentedControl
              aria-label="Effort"
              size="sm"
              defaultValue="medium"
            >
              <SegmentedControlItem value="low">Low</SegmentedControlItem>
              <SegmentedControlItem value="medium">Medium</SegmentedControlItem>
              <SegmentedControlItem value="high">High</SegmentedControlItem>
            </SegmentedControl>
            <SegmentedControl
              aria-label="Detail"
              size="sm"
              defaultValue="normal"
            >
              <SegmentedControlItem value="brief">Brief</SegmentedControlItem>
              <SegmentedControlItem value="normal">Normal</SegmentedControlItem>
              <SegmentedControlItem value="full">In full</SegmentedControlItem>
            </SegmentedControl>
          </div>
          <div className="space-y-1">
            <h4 className="text-label">Small</h4>
            <p className="text-caption text-muted-foreground">
              Settings under something larger, applied as they are pressed.
            </p>
          </div>
        </article>
      </div>
    </Panel>
  );
}
