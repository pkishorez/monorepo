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
import { SettingsFields } from '../../../view/shared/index.ts';
import type { VideoShape } from '../shape.ts';

export function ChangeDrawer({
  state,
  props: { computer, video },
  send,
}: ViewPropsOf<typeof VideoShape>) {
  return (
    <Drawer
      open={state._tag === 'Changing'}
      onOpenChange={(open: boolean) => {
        if (!open) send({ _tag: 'QuestionClosed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>Change settings</DrawerTitle>
        <DrawerDescription>
          {computer.name} then makes the new version by itself.
        </DrawerDescription>
        <div className="flex flex-col gap-4 py-4">
          <SettingsFields
            settings={
              state._tag === 'Changing' ? state.settings : video.settings
            }
            onPick={(settings) => send({ _tag: 'SettingsPicked', settings })}
          />
        </div>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Cancel
          </DrawerClose>
          <Button onClick={() => send({ _tag: 'ChangeConfirmed' })}>
            Save
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}

export function DeleteDrawer({
  state,
  props: { computer },
  title,
  send,
}: ViewPropsOf<typeof VideoShape> & { readonly title: string }) {
  return (
    <Drawer
      open={state._tag === 'Deleting'}
      onOpenChange={(open: boolean) => {
        if (!open) send({ _tag: 'QuestionClosed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>Delete this video?</DrawerTitle>
        <DrawerDescription>
          “{title}” and all that was made from it are deleted from{' '}
          {computer.name} and from this device.
        </DrawerDescription>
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
