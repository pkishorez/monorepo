import {
  List,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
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
import type { DataLeft } from '../shared/index.ts';

export function LeftData({
  computer,
  left,
  onDelete,
}: {
  readonly computer: string;
  readonly left: ReadonlyArray<DataLeft>;
  readonly onDelete: (app: string) => void;
}) {
  if (left.length === 0) return null;
  return (
    <ListSection title="Data left here">
      <List aria-label="Data left here">
        {left.map(({ app, name, isDeleting }) => (
          <ListItem key={app}>
            <div className={rowClass({ press: false })}>
              <ListText>
                <ListTitle>{name}</ListTitle>
              </ListText>
              <Drawer>
                <DrawerTrigger
                  render={<Button variant="destructive" size="sm" />}
                  disabled={isDeleting}
                >
                  {isDeleting ? 'Deleting…' : `Delete ${name}’s data…`}
                </DrawerTrigger>
                <DrawerContent>
                  <DrawerTitle>Delete {name}’s data?</DrawerTitle>
                  <DrawerDescription>
                    Everything {name} kept on {computer} goes for good.
                  </DrawerDescription>
                  <DrawerActions>
                    <DrawerClose
                      render={<Button variant="destructive" />}
                      onClick={() => onDelete(app)}
                    >
                      Delete
                    </DrawerClose>
                  </DrawerActions>
                </DrawerContent>
              </Drawer>
            </div>
          </ListItem>
        ))}
      </List>
    </ListSection>
  );
}
