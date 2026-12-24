import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';

export function DeleteDrawer({
  open,
  title,
  computer,
  onClose,
  onDelete,
}: {
  readonly open: boolean;
  readonly title: string;
  readonly computer: string;
  readonly onClose: () => void;
  readonly onDelete: () => void;
}) {
  return (
    <Drawer
      open={open}
      onOpenChange={(next: boolean) => {
        if (!next) onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>Delete this video?</DrawerTitle>
        <DrawerDescription>
          “{title}” and all that was made from it are deleted from {computer}{' '}
          and from this device.
        </DrawerDescription>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Cancel
          </DrawerClose>
          <Button variant="destructive" onClick={onDelete}>
            Delete
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
