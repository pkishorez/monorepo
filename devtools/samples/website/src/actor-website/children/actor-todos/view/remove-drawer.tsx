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
import type { TodosShape } from '../shape.ts';

export function RemoveDrawer({
  state,
  send,
}: Pick<ViewPropsOf<typeof TodosShape>, 'state' | 'send'>) {
  const isRemoving = state._tag === 'Removing';
  const problem = state._tag === 'AskingToRemove' ? state.problem : null;
  return (
    <Drawer
      open={isRemoving || state._tag === 'AskingToRemove'}
      onOpenChange={(open: boolean) => {
        if (!open) send({ _tag: 'Closed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>Remove all your todos?</DrawerTitle>
        <DrawerDescription>
          {problem === null
            ? 'They are removed for good, everywhere you see them.'
            : `They were not removed: ${problem}.`}
        </DrawerDescription>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Cancel
          </DrawerClose>
          <Button
            variant="destructive"
            disabled={isRemoving}
            onClick={() => send({ _tag: 'RemoveConfirmed' })}
          >
            {isRemoving ? 'Removing…' : 'Remove'}
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
