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

export function RemoveComputer({
  name,
  onRemove,
}: {
  readonly name: string;
  readonly onRemove: () => void;
}) {
  return (
    <Drawer>
      <DrawerTrigger render={<Button variant="destructive" />}>
        Remove {name}…
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>Remove {name}?</DrawerTitle>
        <DrawerDescription>
          It leaves this list. Everything its Apps kept stays on the Computer.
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
