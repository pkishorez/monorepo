import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import {
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import {
  ChevronDownIcon,
  EllipsisIcon,
  ImagesIcon,
  RotateCwIcon,
  SearchIcon,
  TriangleAlertIcon,
} from 'lucide-react';

import { Bar } from '../../../../view/shared/index.js';
import type { Mode } from '../../../../logic/shared/index.js';
import type { Over } from '../../logic/shared/index.js';

export function Top({
  name,
  back,
  branch,
  mode,
  changed,
  problems,
  pictures,
  onBack,
  onBranch,
  onMode,
  onOver,
  onPictures,
  onReread,
}: {
  readonly name: string;
  readonly back: string;
  readonly branch: string | null;
  readonly mode: Mode;
  readonly changed: number;
  readonly problems: number;
  readonly pictures: boolean;
  readonly onBack: () => void;
  readonly onBranch: () => void;
  readonly onMode: (mode: Mode) => void;
  readonly onOver: (over: Over) => void;
  readonly onPictures: () => void;
  readonly onReread: () => void;
}) {
  return (
    <>
      <Bar back={{ label: back, go: onBack }} under={false}>
        {branch === null ? (
          <HeaderTitle>{name}</HeaderTitle>
        ) : (
          <button
            type="button"
            aria-label={`${name}, on ${branch}. Choose a branch`}
            className="focus-ring -my-1 flex min-w-0 flex-1 rounded-control py-1 text-left"
            onClick={onBranch}
          >
            <HeaderTitle
              className="first:pl-1"
              subtitle={
                <span className="flex items-center gap-0.5">
                  <span className="truncate">{branch}</span>
                  <ChevronDownIcon aria-hidden className="size-3 shrink-0" />
                </span>
              }
            >
              {name}
            </HeaderTitle>
          </button>
        )}
        <HeaderActions>
          {pictures ? (
            <Button
              size="icon"
              variant="ghost"
              aria-label="Pictures of its Stories"
              title="Pictures of its Stories"
              onClick={onPictures}
            >
              <ImagesIcon />
            </Button>
          ) : null}
          <Button
            size="icon"
            variant="ghost"
            aria-label="Search"
            title="Search"
            onClick={() => onOver('Search')}
          >
            <SearchIcon />
          </Button>
          <Menu>
            <MenuTrigger
              render={
                <Button size="icon" variant="ghost" aria-label="More">
                  <EllipsisIcon />
                </Button>
              }
            />
            <MenuContent align="end" aria-label={name}>
              <MenuItem onClick={() => onOver('Problems')}>
                <TriangleAlertIcon />
                {problems === 0 ? 'Problems' : `Problems (${problems})`}
              </MenuItem>
              <MenuItem onClick={onReread}>
                <RotateCwIcon />
                Read it again
              </MenuItem>
            </MenuContent>
          </Menu>
        </HeaderActions>
      </Bar>
      <div className="shrink-0 px-3 pt-1">
        <SegmentedControl<Mode>
          aria-label="What to see of the project"
          className="flex w-full"
          value={mode}
          onValueChange={(next) => next === null || onMode(next)}
        >
          <SegmentedControlItem value="files">Files</SegmentedControlItem>
          <SegmentedControlItem value="changes">
            Changes
            {changed === 0 ? null : (
              <span className="text-caption text-muted-foreground tabular-nums">
                {changed}
              </span>
            )}
          </SegmentedControlItem>
          <SegmentedControlItem value="explore">Explore</SegmentedControlItem>
        </SegmentedControl>
      </div>
    </>
  );
}
