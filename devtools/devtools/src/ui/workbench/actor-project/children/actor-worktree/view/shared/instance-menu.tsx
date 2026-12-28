import { EllipsisIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';

export function InstanceMenu({
  name,
  data,
  isUp,
  onStart,
  onRebuild,
  onStop,
  onDelete,
}: {
  readonly name: string;
  readonly data: string | null;
  readonly isUp: boolean;
  readonly onStart: () => void;
  readonly onRebuild: (() => void) | null;
  readonly onStop: () => void;
  readonly onDelete: () => void;
}) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Menu
        onAction={(action: string) => {
          if (action === 'start') onStart();
          if (action === 'rebuild') onRebuild?.();
          if (action === 'stop') onStop();
          if (action === 'delete') setIsAsking(true);
        }}
      >
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`More for ${name}`}
              className="text-muted-foreground"
            />
          }
        >
          <EllipsisIcon aria-hidden />
        </MenuTrigger>
        <MenuContent>
          <MenuItem value="start">{isUp ? 'Restart' : 'Start'}</MenuItem>
          {onRebuild !== null && (
            <MenuItem value="rebuild">
              {isUp ? 'Build and restart' : 'Build and start'}
            </MenuItem>
          )}
          {isUp && <MenuItem value="stop">Stop</MenuItem>}
          <MenuSeparator />
          <MenuItem value="delete" destructive>
            Delete…
          </MenuItem>
        </MenuContent>
      </Menu>
      <Drawer open={isAsking} onOpenChange={setIsAsking}>
        <DrawerContent>
          <DrawerTitle>Delete {name}?</DrawerTitle>
          <DrawerDescription>
            {data === null
              ? 'It stops, and is gone from this worktree until you start it again.'
              : 'It stops, and what it kept in this worktree is deleted for good.'}
          </DrawerDescription>
          <DrawerActions>
            <DrawerClose render={<Button variant="secondary" />}>
              Cancel
            </DrawerClose>
            <Button
              variant="destructive"
              onClick={() => {
                setIsAsking(false);
                onDelete();
              }}
            >
              Delete {name}
            </Button>
          </DrawerActions>
        </DrawerContent>
      </Drawer>
    </>
  );
}
