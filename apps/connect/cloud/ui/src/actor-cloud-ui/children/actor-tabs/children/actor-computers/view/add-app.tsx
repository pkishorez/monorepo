import { PlusIcon } from 'lucide-react';
import {
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import { AppGlyph } from '../../../view/shared/index.ts';

export function AddApp({
  apps,
  onAdd,
}: {
  readonly apps: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly icon: string;
    readonly description: string;
  }>;
  readonly onAdd: (app: string) => void;
}) {
  return (
    <ListItem divider="glyph">
      <Drawer>
        <DrawerTrigger
          render={
            <button
              {...ROW_DATA}
              type="button"
              className={rowClass({ lines: 2 })}
            />
          }
        >
          <ListGlyph>
            <PlusIcon aria-hidden />
          </ListGlyph>
          <ListText>
            <ListTitle>Add an App</ListTitle>
          </ListText>
        </DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Add an App</DrawerTitle>
          <DrawerDescription>
            It joins your Apps and gets a tab. Only Computers you choose run it.
          </DrawerDescription>
          <ul className="flex flex-col divide-y divide-border pt-2">
            {apps.map(({ id, name, icon, description }) => (
              <li key={id} className="flex min-h-15 items-center gap-3 py-2">
                <AppGlyph icon={icon} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-control font-medium">{name}</span>
                  <span className="text-caption text-pretty text-muted-foreground">
                    {description}
                  </span>
                </span>
                <DrawerClose
                  render={
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Add ${name}`}
                    />
                  }
                  onClick={() => onAdd(id)}
                >
                  Add
                </DrawerClose>
              </li>
            ))}
          </ul>
        </DrawerContent>
      </Drawer>
    </ListItem>
  );
}
