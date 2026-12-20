import { ListFilterIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { TreeShape } from '../shape.js';
import { changedOptionsOf, optionsOf } from '../shared/index.js';

type Self = ViewPropsOf<typeof TreeShape>;

type Unchanged = 'show' | 'dim' | 'hide';

export function Options(self: Self) {
  const { send } = self;
  const options = optionsOf(self);
  const changed = changedOptionsOf(self);
  return (
    <Popover modal={false}>
      <PopoverTrigger
        render={
          <Button
            size="icon"
            variant="quiet"
            aria-label={
              changed === 0
                ? 'Filter options'
                : `Filter options, ${changed} changed`
            }
            className="relative shrink-0"
          />
        }
      >
        <ListFilterIcon aria-hidden />
        <span
          aria-hidden
          className={
            changed === 0
              ? 'hidden'
              : 'absolute top-1.5 right-1.5 size-2 rounded-full bg-(--change-modified)'
          }
        />
      </PopoverTrigger>
      <PopoverContent className="flex w-72 flex-col gap-3 p-3">
        <PopoverTitle>Show in the tree</PopoverTitle>
        <SwitchRow
          title="Hide reviewed"
          caption="Files you reviewed, and folders with all reviewed"
          checked={options.hideReviewed}
          onCheckedChange={(hidden: boolean) =>
            send({ _tag: 'HideReviewedChosen', hidden })
          }
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-label">Unchanged files</span>
          <SegmentedControl<Unchanged>
            size="sm"
            aria-label="Unchanged files"
            value={options.unchanged}
            onValueChange={(unchanged: Unchanged | null) => {
              if (unchanged !== null)
                send({ _tag: 'UnchangedChosen', unchanged });
            }}
          >
            <SegmentedControlItem value="show" className="flex-auto">
              Show
            </SegmentedControlItem>
            <SegmentedControlItem value="dim" className="flex-auto">
              Dim
            </SegmentedControlItem>
            <SegmentedControlItem value="hide" className="flex-auto">
              Hide
            </SegmentedControlItem>
          </SegmentedControl>
        </div>
      </PopoverContent>
    </Popover>
  );
}
