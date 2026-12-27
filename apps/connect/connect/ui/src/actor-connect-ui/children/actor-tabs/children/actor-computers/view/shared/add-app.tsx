import type { ReactNode } from 'react';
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
import { AppGlyph } from '../../../../view/shared/index.ts';

interface Offered {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly description: string;
}

export function AddApp({
  line,
  apps,
  coming,
  onAdd,
}: {
  readonly line: string;
  readonly apps: ReadonlyArray<Offered>;
  readonly coming: ReadonlyArray<Offered>;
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
          <DrawerDescription>{line}</DrawerDescription>
          <ul className="flex flex-col divide-y divide-border pt-2">
            {apps.map((app) => (
              <OneApp key={app.id} app={app}>
                <DrawerClose
                  render={
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={`Add ${app.name}`}
                    />
                  }
                  onClick={() => onAdd(app.id)}
                >
                  Add
                </DrawerClose>
              </OneApp>
            ))}
            {coming.map((app) => (
              <OneApp key={app.id} app={app}>
                <span className="shrink-0 text-caption text-muted-foreground">
                  After the update
                </span>
              </OneApp>
            ))}
          </ul>
        </DrawerContent>
      </Drawer>
    </ListItem>
  );
}

function OneApp({
  app: { name, icon, description },
  children,
}: {
  readonly app: Offered;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex min-h-15 items-center gap-3 py-2">
      <AppGlyph icon={icon} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-control font-medium">{name}</span>
        <span className="text-caption text-pretty text-muted-foreground">
          {description}
        </span>
      </span>
      {children}
    </li>
  );
}
