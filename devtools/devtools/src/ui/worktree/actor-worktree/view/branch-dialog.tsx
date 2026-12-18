import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  List,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';

export function BranchDialog({
  open,
  onOpenChange,
  branches,
  adding,
  onPick,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly branches: ReadonlyArray<string> | null;
  readonly adding: string | null;
  readonly onPick: (branch: string) => void;
}) {
  const [query, setQuery] = useState('');
  const shown = (branches ?? []).filter((one) =>
    one.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog phone="top" open={open} onOpenChange={onOpenChange}>
      <DialogContent initialFocus="input">
        <DialogTitle>Open a branch</DialogTitle>
        <DialogDescription>
          It is checked out in a new worktree, in the project’s
          .claude/worktrees.
        </DialogDescription>
        <Input
          aria-label="Find a branch"
          value={query}
          placeholder="Find a branch"
          autoComplete="off"
          spellCheck={false}
          onValueChange={(value: string) => setQuery(value)}
        />
        <div className="max-h-80 overflow-y-auto">
          {branches === null ? (
            <div aria-busy="true" className="flex flex-col gap-3 py-2">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-5 w-48" />
              ))}
            </div>
          ) : shown.length === 0 ? (
            <p className="py-3 text-label text-muted-foreground">
              {branches.length === 0
                ? 'Every branch is already checked out somewhere.'
                : 'No branch has that in its name.'}
            </p>
          ) : (
            <List aria-label="Branches" navigable>
              {shown.map((branch) => (
                <ListItem key={branch}>
                  <button
                    type="button"
                    {...ROW_DATA}
                    disabled={adding !== null}
                    className={rowClass()}
                    onClick={() => onPick(branch)}
                  >
                    <ListText>
                      <ListTitle>
                        {adding === branch ? `Checking out ${branch}…` : branch}
                      </ListTitle>
                    </ListText>
                  </button>
                </ListItem>
              ))}
            </List>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
