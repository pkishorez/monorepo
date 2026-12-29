import { useState } from 'react';
import type { ReactNode } from 'react';
import { FolderIcon, PlusIcon } from 'lucide-react';
import {
  List,
  ListChevron,
  ListGlyph,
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
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import { cn } from '@kestack/web-platform/ui/foundations';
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
  isHere,
  asButton,
  isNext,
  onAdd,
  onFolder,
}: {
  readonly computer: string;
  readonly apps: ReadonlyArray<Offered>;
  readonly coming: ReadonlyArray<Offered>;
  readonly isHere: boolean;
  readonly asButton: boolean;
  readonly isNext: boolean;
  readonly onAdd: (app: string) => void;
  readonly onFolder: () => void;
}) {
  const [isOpen, setOpen] = useState(false);
  const folderLine = isHere
    ? `A Local App you’re building on ${computer}`
    : `${computer} has to be online to look through its folders`;
  return (
    <Drawer open={isOpen} onOpenChange={setOpen}>
      <DrawerTrigger
        render={
          asButton ? (
            <Button
              variant={isNext ? 'primary' : 'secondary'}
              aria-label={`Add an App to ${computer}`}
            >
              <PlusIcon aria-hidden />
              Add an App
            </Button>
          ) : (
            <Tile
              aria-label={`Add an App to ${computer}`}
              icon={<PlusIcon aria-hidden strokeWidth={1.75} />}
              name="Add"
              tone="add"
            />
          )
        }
      />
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
          <ListItem divider="glyph">
            <DrawerClose
              render={
                <button
                  type="button"
                  className={cn(rowClass({ lines: 2 }), 'disabled:opacity-50')}
                />
              }
              disabled={!isHere}
              aria-label="From a folder"
              aria-description={folderLine}
              onClick={onFolder}
            >
              <ListGlyph>
                <FolderIcon aria-hidden />
              </ListGlyph>
              <Words name="From a folder" line={folderLine} />
              <ListChevron />
            </DrawerClose>
          </ListItem>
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
