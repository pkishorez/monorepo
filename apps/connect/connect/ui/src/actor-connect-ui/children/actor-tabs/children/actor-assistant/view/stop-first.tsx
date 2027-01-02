import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';

export function StopFirst({
  isOpen,
  onKeep,
  onStop,
}: {
  readonly isOpen: boolean;
  readonly onKeep: () => void;
  readonly onStop: () => void;
}) {
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onKeep();
      }}
    >
      <DrawerContent finalFocus="none">
        <DrawerTitle>Stop it and archive?</DrawerTitle>
        <DrawerDescription>
          You can bring the chat back later, but not the work it was doing.
        </DrawerDescription>
        <DrawerActions>
          <Button variant="secondary" onClick={onKeep}>
            Keep it
          </Button>
          <Button onClick={onStop}>Stop and archive</Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
