import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { List, ListOption } from '@kestack/web-platform/ui/blocks/list';

export function Choice<T extends string>({
  isOpen,
  title,
  line,
  chosen,
  options,
  onClose,
  onChoose,
}: {
  readonly isOpen: boolean;
  readonly title: string;
  readonly line: string;
  readonly chosen: T | null;
  readonly options: ReadonlyArray<{
    readonly value: T | null;
    readonly name: string;
  }>;
  readonly onClose: () => void;
  readonly onChoose: (value: T | null) => void;
}) {
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>{title}</DrawerTitle>
        <DrawerDescription>{line}</DrawerDescription>
        <List aria-label={title} navigable>
          {options.map(({ value, name }) => (
            <ListOption
              key={value}
              title={name}
              chosen={value === chosen}
              onChoose={() => {
                if (value !== chosen) onChoose(value);
                onClose();
              }}
            />
          ))}
        </List>
      </DrawerContent>
    </Drawer>
  );
}
