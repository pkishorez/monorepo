import { EllipsisIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';

export function ProjectMenu({
  name,
  onRemove,
}: {
  readonly name: string;
  readonly onRemove: () => void;
}) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Menu onAction={() => setIsAsking(true)}>
        <MenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`More for ${name}`}
            />
          }
        >
          <EllipsisIcon aria-hidden />
        </MenuTrigger>
        <MenuContent>
          <MenuItem value="remove" destructive>
            Remove project…
          </MenuItem>
        </MenuContent>
      </Menu>
      <Drawer open={isAsking} onOpenChange={setIsAsking}>
        <DrawerContent>
          <DrawerTitle>Remove {name}?</DrawerTitle>
          <DrawerDescription>
            Its apps stop, and it leaves this list. Its folder and its data stay
            as they are, so you can add it again.
          </DrawerDescription>
          <DrawerActions>
            <DrawerClose render={<Button variant="secondary" />}>
              Cancel
            </DrawerClose>
            <Button
              variant="destructive"
              onClick={() => {
                setIsAsking(false);
                onRemove();
              }}
            >
              Remove {name}
            </Button>
          </DrawerActions>
        </DrawerContent>
      </Drawer>
    </>
  );
}
