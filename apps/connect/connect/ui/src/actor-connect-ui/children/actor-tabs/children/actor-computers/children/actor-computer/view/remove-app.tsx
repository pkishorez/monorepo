import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';

export function RemoveApp({
  name,
  computer,
  onRemove,
}: {
  readonly name: string;
  readonly computer: string;
  readonly onRemove: () => void;
}) {
  return (
    <Drawer>
      <DrawerTrigger render={<Button variant="secondary" size="sm" />}>
        Remove {name}…
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>
          Remove {name} from {computer}?
        </DrawerTitle>
        <DrawerDescription>
          It leaves this Computer. What it kept stays, until you delete it here.
        </DrawerDescription>
        <DrawerActions>
          <DrawerClose
            render={<Button variant="destructive" />}
            onClick={onRemove}
          >
            Remove
          </DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
