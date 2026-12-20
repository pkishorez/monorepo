import { ArrowLeftRightIcon, CheckIcon } from 'lucide-react';
import {
  List,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { agoOf } from '../../../shared/index.js';
import type { SideSchema } from '../shape.js';
import {
  baseOf,
  branchOf,
  commitsShownOf,
  compareLineOf,
  compareSourceOf,
  readOf,
  refNamesOf,
} from '../shared/index.js';
import type { Self } from './self.js';

type Side = typeof SideSchema.Type;

const SIDES: ReadonlyArray<{ readonly value: Side; readonly label: string }> = [
  { value: 'base', label: 'Base' },
  { value: 'head', label: 'Head' },
];

export function CompareTab(self: Self) {
  const { model, send } = self;
  const source = compareSourceOf(self);
  return (
    <div className="flex flex-col gap-4 pt-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {SIDES.map(({ value, label }) => (
          <BranchChoice key={value} {...self} side={value} label={label} />
        ))}
      </div>
      <p className="text-caption text-muted-foreground">
        {compareLineOf(self)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={source === null}
          onClick={() => {
            if (source !== null) send({ _tag: 'ReviewAsked', source });
          }}
        >
          Review
        </Button>
        <Button
          variant="quiet"
          size="sm"
          disabled={model.head.commit === null}
          onClick={() => send({ _tag: 'OneCommitAsked' })}
        >
          One commit
        </Button>
        <Button
          variant="quiet"
          size="sm"
          disabled={source === null}
          onClick={() => send({ _tag: 'Swapped' })}
        >
          <ArrowLeftRightIcon aria-hidden />
          Swap
        </Button>
      </div>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-caption text-muted-foreground">
          Commits on {branchOf(self, model.side) ?? 'the branch'}
        </h2>
        <SegmentedControl<Side>
          size="sm"
          aria-label="Which side"
          value={model.side}
          onValueChange={(side: Side | null) => {
            if (side !== null) send({ _tag: 'SideChosen', side });
          }}
        >
          {SIDES.map(({ value, label }) => (
            <SegmentedControlItem key={value} value={value}>
              {label}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>
      <Commits {...self} />
    </div>
  );
}

function BranchChoice(
  self: Self & { readonly side: Side; readonly label: string },
) {
  const { send, side, label } = self;
  const names = refNamesOf(self);
  const value = side === 'base' ? baseOf(self).branch : branchOf(self, side);
  const items = names.map((name) => ({ value: name, label: name }));
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-caption text-muted-foreground">{label}</span>
      <Select
        items={items}
        value={value}
        placeholder="Choose a branch"
        onValueChange={(branch: string | null) => {
          if (branch !== null) send({ _tag: 'BranchChosen', side, branch });
        }}
      >
        <SelectTrigger aria-label={label} className="font-mono">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              <span className="font-mono">{item.label}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

function Commits(self: Self) {
  const { model, send } = self;
  const side = model.side;
  const read = readOf(self, 'commits');
  const chosen = model[side].commit;
  if (branchOf(self, side) === null) return null;
  if (read._tag === 'Pending')
    return (
      <div aria-busy>
        <Skeleton className="h-11 w-full" />
      </div>
    );
  const now = Date.now();
  return (
    <List navigable aria-label="Commits">
      <ListItem>
        <button
          type="button"
          {...ROW_DATA}
          className={rowClass({ lines: 1 })}
          onClick={() => send({ _tag: 'CommitChosen', side, commit: null })}
        >
          <Mark on={chosen === null} />
          <ListText>
            <ListTitle>Its tip, following the branch</ListTitle>
          </ListText>
        </button>
      </ListItem>
      {commitsShownOf(self).map((commit) => (
        <ListItem key={commit.sha}>
          <button
            type="button"
            {...ROW_DATA}
            className={rowClass({ lines: 2 })}
            onClick={() =>
              send({ _tag: 'CommitChosen', side, commit: commit.sha })
            }
          >
            <Mark on={chosen === commit.sha} />
            <ListText>
              <ListTitle>{commit.subject}</ListTitle>
              <span className="truncate text-caption text-muted-foreground">
                <span className="font-mono">{commit.sha.slice(0, 7)}</span> ·{' '}
                {commit.author} · {agoOf(commit.committedAt, now)}
              </span>
            </ListText>
          </button>
        </ListItem>
      ))}
    </List>
  );
}

function Mark({ on }: { readonly on: boolean }) {
  return (
    <span className="flex size-4 shrink-0 items-center justify-center text-primary">
      {on && <CheckIcon aria-label="Chosen" />}
    </span>
  );
}
