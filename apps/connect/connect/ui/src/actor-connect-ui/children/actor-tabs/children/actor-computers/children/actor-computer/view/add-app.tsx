import { useState } from 'react';
import type { ReactNode } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import { AppGlyph } from '../../../../../view/shared/index.ts';
import { Tile } from './tile.tsx';

interface Offered {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly description: string;
}

export function AddApp({
  computer,
  apps,
  coming,
  onAdd,
}: {
  readonly computer: string;
  readonly apps: ReadonlyArray<Offered>;
  readonly coming: ReadonlyArray<Offered>;
  readonly onAdd: (app: string) => void;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <Drawer open={isOpen} onOpenChange={setOpen}>
      {apps.length + coming.length > 0 && (
        <li>
          <DrawerTrigger
            render={
              <Tile
                aria-label={`Add an App to ${computer}`}
                icon={<PlusIcon aria-hidden strokeWidth={1.75} />}
                name="Add"
                tone="add"
              />
            }
          />
        </li>
      )}
      <DrawerContent>
        <DrawerTitle>Add an App</DrawerTitle>
        <DrawerDescription>
          It runs on {computer}, and gets a tab.
        </DrawerDescription>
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
                Update Connect first
              </span>
            </OneApp>
          ))}
        </ul>
      </DrawerContent>
    </Drawer>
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
