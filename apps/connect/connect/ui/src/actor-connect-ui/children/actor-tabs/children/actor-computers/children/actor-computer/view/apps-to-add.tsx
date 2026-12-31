import type { ReactNode } from 'react';
import {
  List,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { AppGlyph } from '../../../../../view/shared/index.ts';

interface Offered {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly description: string;
}

export function AppsToAdd({
  isOpen,
  computer,
  apps,
  coming,
  onOpenChange,
  onAdd,
}: {
  readonly isOpen: boolean;
  readonly computer: string;
  readonly apps: ReadonlyArray<Offered>;
  readonly coming: ReadonlyArray<Offered>;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly onAdd: (app: string) => void;
}) {
  return (
    <Drawer open={isOpen} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerTitle>Add an App</DrawerTitle>
        <DrawerDescription>
          It runs on {computer}, and gets a tab.
        </DrawerDescription>
        <List aria-label="Apps to add">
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
        </List>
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
    <ListItem divider="glyph">
      <div className={rowClass({ lines: 2, press: false })}>
        <AppGlyph icon={icon} />
        <Words name={name} line={description} />
        {children}
      </div>
    </ListItem>
  );
}

function Words({
  name,
  line,
}: {
  readonly name: string;
  readonly line: string;
}) {
  return (
    <ListText>
      <ListTitle>{name}</ListTitle>
      <span className="text-caption text-pretty text-muted-foreground">
        {line}
      </span>
    </ListText>
  );
}
