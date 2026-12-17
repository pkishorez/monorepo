import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Input,
  InputClear,
  InputGroup,
} from '@kestack/web-platform/ui/components/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { CheckIcon } from 'lucide-react';

import { shortenHome } from '../../../../server/rpc/contract/index.js';
import {
  uncommittedBase,
  type Branches,
} from '../../../../server/rpc/git/contract/index.js';
import { branchesFound, type Picking } from '../logic/shared/index.js';

export function BranchPicker({
  picking: { of, query },
  branches,
  branch,
  base,
  blocked,
  onOf,
  onSearch,
  onBranch,
  onBase,
  onClose,
}: {
  readonly picking: Picking;
  readonly branches: Branches;
  readonly branch: string | null;
  readonly base: string | null;
  readonly blocked: string | null;
  readonly onOf: (of: Picking['of']) => void;
  readonly onSearch: (query: string) => void;
  readonly onBranch: (name: string) => void;
  readonly onBase: (name: string) => void;
  readonly onClose: () => void;
}) {
  const found = branchesFound(branches, query);
  const chosen = of === 'branch' ? branch : base;
  const choose = of === 'branch' ? onBranch : onBase;
  const uncommitted = of === 'base' && query.trim() === '';
  return (
    <Dialog open phone="top" onOpenChange={(open) => open || onClose()}>
      <DialogContent>
        <DialogBar>
          <DialogTitle>Branches</DialogTitle>
          <DialogClose render={<Button variant="secondary">Close</Button>} />
        </DialogBar>
        <SegmentedControl
          aria-label="Choose the branch, or what to compare it to"
          value={of}
          onValueChange={(next) => next === null || onOf(next)}
        >
          <SegmentedControlItem value="branch">Show</SegmentedControlItem>
          <SegmentedControlItem value="base">Compare to</SegmentedControlItem>
        </SegmentedControl>
        {of === 'base' && blocked !== null ? (
          <p className="text-caption text-pretty text-muted-foreground">
            {blocked}
          </p>
        ) : null}
        <InputGroup>
          <Input
            aria-label="Search branches"
            placeholder="Search branches"
            value={query}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => onSearch(event.target.value)}
          />
          <InputClear onClick={() => onSearch('')} />
        </InputGroup>
        {found.length === 0 ? (
          <p className="py-8 text-center text-body text-pretty text-muted-foreground">
            No branch is called “{query.trim()}”.
          </p>
        ) : (
          <div className="-mx-4 max-h-80 min-h-0 overflow-y-auto overscroll-contain px-4">
            <List aria-label="Branches" navigable>
              {uncommitted ? (
                <Row
                  name="Last commit"
                  caption="Only what is not committed yet"
                  on={chosen === uncommittedBase}
                  onChoose={() => choose(uncommittedBase)}
                />
              ) : null}
              {found.map(({ name, remote, worktree }) => (
                <Row
                  key={name}
                  name={name}
                  caption={
                    name === branches.current
                      ? 'The project folder is on it'
                      : worktree !== null
                        ? `Worktree in ${shortenHome(worktree)}`
                        : remote
                          ? 'Remote, as last fetched'
                          : null
                  }
                  on={chosen === name}
                  onChoose={() => choose(name)}
                />
              ))}
            </List>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Row({
  name,
  caption,
  on,
  onChoose,
}: {
  readonly name: string;
  readonly caption: string | null;
  readonly on: boolean;
  readonly onChoose: () => void;
}) {
  return (
    <ListItem>
      <button
        type="button"
        data-list-row=""
        aria-current={on || undefined}
        className={rowClass({ lines: caption === null ? 1 : 2 })}
        onClick={onChoose}
      >
        <ListText>
          <ListTitle>{name}</ListTitle>
          {caption === null ? null : <ListCaption>{caption}</ListCaption>}
        </ListText>
        {on ? <CheckIcon aria-hidden className="size-4 shrink-0" /> : null}
      </button>
    </ListItem>
  );
}
