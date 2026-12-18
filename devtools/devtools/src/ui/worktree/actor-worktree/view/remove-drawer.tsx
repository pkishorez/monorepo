import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';

export function RemoveDrawer({
  open,
  onOpenChange,
  name,
  removing,
  onRemove,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly name: string;
  readonly removing: boolean;
  readonly onRemove: () => void;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerTitle>Remove this worktree?</DrawerTitle>
        <DrawerDescription>
          {`${name} goes from this machine. Its branch stays. git refuses while anything in it is uncommitted.`}
        </DrawerDescription>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Cancel
          </DrawerClose>
          <Button variant="destructive" disabled={removing} onClick={onRemove}>
            Remove
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
