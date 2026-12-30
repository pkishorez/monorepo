import { BotIcon, FolderIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  List,
  ListCaption,
  ListChevron,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';

export function AddAgent({
  isOpen,
  computer,
  kinds,
  onOpenChange,
  onAdd,
  onFolder,
}: {
  readonly isOpen: boolean;
  readonly computer: string;
  readonly kinds: ReadonlyArray<{
    readonly kind: AgentSeen['kind'];
    readonly isAnother: boolean;
  }>;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly onAdd: (kind: AgentSeen['kind']) => void;
  readonly onFolder: () => void;
}) {
  return (
    <Drawer open={isOpen} onOpenChange={onOpenChange}>
      <DrawerContent>
        <DrawerTitle>Add an agent</DrawerTitle>
        <DrawerDescription>
          It works on {computer}. You sign in next.
        </DrawerDescription>
        <List aria-label="Agents to add" navigable>
          {kinds.map(({ kind, isAnother }) => (
            <Row
              key={kind}
              icon={<BotIcon aria-hidden />}
              name={isAnother ? `Another ${kind} account` : kind}
              onPress={() => onAdd(kind)}
            />
          ))}
          <Row
            icon={<FolderIcon aria-hidden />}
            name="From a folder"
            line="One that is already signed in"
            onPress={onFolder}
          />
        </List>
      </DrawerContent>
    </Drawer>
  );
}

function Row({
  icon,
  name,
  line,
  onPress,
}: {
  readonly icon: ReactNode;
  readonly name: string;
  readonly line?: string;
  readonly onPress: () => void;
}) {
  return (
    <ListItem divider="glyph">
      <DrawerClose
        render={
          <button
            type="button"
            {...ROW_DATA}
            className={rowClass({ lines: line === undefined ? 1 : 2 })}
          />
        }
        onClick={onPress}
      >
        <ListGlyph>{icon}</ListGlyph>
        <ListText>
          <ListTitle>{name}</ListTitle>
          {line !== undefined && <ListCaption>{line}</ListCaption>}
        </ListText>
        <ListChevron />
      </DrawerClose>
    </ListItem>
  );
}
