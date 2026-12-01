import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import type { Instance } from '../../../logic/shared/index.ts';
import { InstanceList } from './instances.tsx';

type PickerProps = {
  readonly open: boolean;
  readonly online: boolean;
  readonly instances: ReadonlyArray<Instance>;
  readonly shown: string | null;
  readonly onPick: (instance: string) => void;
  readonly onClose: () => void;
};

export function Picker(props: PickerProps) {
  return (
    <Drawer
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>Show to-dos from</DrawerTitle>
        <DrawerDescription>
          Each Instance keeps its own list. This phone remembers your pick.
        </DrawerDescription>
        <div className="flex flex-col pb-2">
          <InstanceList
            online={props.online}
            instances={props.instances}
            shown={props.shown}
            onPick={props.onPick}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
