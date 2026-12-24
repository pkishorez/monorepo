import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { todoToDelete } from '../shared/index.ts';
import type { TodosShape } from '../shape.ts';

export function DeleteDrawer(self: ViewPropsOf<typeof TodosShape>) {
  const { state, send } = self;
  const asked = todoToDelete(self);
  return (
    <Drawer
      open={state._tag === 'Deleting'}
      onOpenChange={(open: boolean) => {
        if (!open) send({ _tag: 'DeleteClosed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>Delete this todo?</DrawerTitle>
        {asked !== undefined && (
          <DrawerDescription>
            “{asked.row.title}” is deleted from {asked.computer.name}.
          </DrawerDescription>
        )}
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Cancel
          </DrawerClose>
          <Button
            variant="destructive"
            onClick={() => send({ _tag: 'DeleteConfirmed' })}
          >
            Delete
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
