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
  runningOn,
  onRemove,
}: {
  readonly name: string;
  readonly runningOn: ReadonlyArray<string>;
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
          {runningOn.length === 0
            ? 'It leaves your Apps, and its tab goes.'
            : `It stops on ${names.format(runningOn)}, and its tab goes.`}{' '}
          What it kept stays on each Computer.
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
