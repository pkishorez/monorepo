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

const names = new Intl.ListFormat('en');

export function RemoveApp({
  name,
  computers,
  onRemove,
}: {
  readonly name: string;
  readonly computers: ReadonlyArray<string>;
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
          It leaves {names.format(computers)}, and its tab goes. What it kept
          stays there.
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
