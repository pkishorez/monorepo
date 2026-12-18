import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  List,
  ListCaption,
  ListCheck,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CheckIcon } from 'lucide-react';
import { nameOf, type Worktree } from '../logic/shared/index.js';

export function SwitchDrawer({
  open,
  onOpenChange,
  worktrees,
  current,
  onPick,
  onNew,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly worktrees: ReadonlyArray<Worktree>;
  readonly current: string;
  readonly onPick: (path: string) => void;
  readonly onNew: () => void;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerTitle>Worktrees</DrawerTitle>
        <List aria-label="Worktrees" navigable>
          {worktrees.map((worktree) => (
            <ListItem key={worktree.path} divider="check">
              <button
                type="button"
                {...ROW_DATA}
                aria-current={worktree.path === current ? 'true' : undefined}
                className={rowClass({ lines: 2 })}
                onClick={() => onPick(worktree.path)}
              >
                <ListCheck>
                  {worktree.path === current && (
                    <CheckIcon aria-hidden className="size-4" />
                  )}
                </ListCheck>
                <ListText>
                  <ListTitle>{nameOf(worktree)}</ListTitle>
                  <ListCaption>
                    {worktree.main ? `main · ${worktree.path}` : worktree.path}
                  </ListCaption>
                </ListText>
              </button>
            </ListItem>
          ))}
        </List>
        <Button variant="secondary" onClick={onNew}>
          Open a branch in a new worktree
        </Button>
      </DrawerContent>
    </Drawer>
  );
}
