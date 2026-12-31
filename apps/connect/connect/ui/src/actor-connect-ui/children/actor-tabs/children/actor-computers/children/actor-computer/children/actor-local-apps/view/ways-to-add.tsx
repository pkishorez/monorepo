import type { ReactNode } from 'react';
import { FolderIcon, SparklesIcon } from 'lucide-react';
import {
  List,
  ListChevron,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { cn } from '@kestack/web-platform/ui/foundations';

export function WaysToAdd({
  isOpen,
  computer,
  isHere,
  onOpenChange,
  onNew,
  onFolder,
}: {
  readonly isOpen: boolean;
  readonly computer: string;
  readonly isHere: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly onNew: () => void;
  readonly onFolder: () => void;
}) {
  return (
    <Drawer open={isOpen} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerTitle>Add a Local App</DrawerTitle>
        <DrawerDescription>
          {isHere
            ? `It runs on ${computer} only, from its own code.`
            : `${computer} has to be online first.`}
        </DrawerDescription>
        <List aria-label="Ways to add one">
          <Way
            name="Make a new one"
            line="Tell the Assistant what you want"
            icon={<SparklesIcon aria-hidden />}
            isOff={!isHere}
            onChoose={onNew}
          />
          <Way
            name="From a folder"
            line={`One that is already on ${computer}`}
            icon={<FolderIcon aria-hidden />}
            isOff={!isHere}
            onChoose={onFolder}
          />
        </List>
      </DrawerContent>
    </Drawer>
  );
}

function Way({
  name,
  line,
  icon,
  isOff,
  onChoose,
}: {
  readonly name: string;
  readonly line: string;
  readonly icon: ReactNode;
  readonly isOff: boolean;
  readonly onChoose: () => void;
}) {
  return (
    <ListItem divider="glyph">
      <DrawerClose
        render={
          <button
            type="button"
            className={cn(rowClass({ lines: 2 }), 'disabled:opacity-50')}
          />
        }
        disabled={isOff}
        aria-label={name}
        aria-description={line}
        onClick={onChoose}
      >
        <ListGlyph>{icon}</ListGlyph>
        <ListText>
          <ListTitle>{name}</ListTitle>
          <span className="text-caption text-pretty text-muted-foreground">
            {line}
          </span>
        </ListText>
        <ListChevron />
      </DrawerClose>
    </ListItem>
  );
}
