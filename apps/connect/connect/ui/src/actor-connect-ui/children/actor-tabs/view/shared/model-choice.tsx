import { useState } from 'react';
import {
  List,
  ListChevron,
  ListItem,
  ListOption,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';

interface Model {
  readonly id: string;
  readonly name: string;
}

interface Choosing {
  readonly chosen: string | null;
  readonly newest: ReadonlyArray<Model>;
  readonly older: ReadonlyArray<Model>;
  readonly onClose: () => void;
  readonly onChoose: (model: string | null) => void;
}

export function ModelChoice({
  isOpen,
  ...choosing
}: Choosing & { readonly isOpen: boolean }) {
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) choosing.onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>Model</DrawerTitle>
        <DrawerDescription>
          Automatic follows what the agent itself recommends.
        </DrawerDescription>
        <Models {...choosing} />
      </DrawerContent>
    </Drawer>
  );
}

function Models({ chosen, newest, older, onClose, onChoose }: Choosing) {
  const [hasOlder, setHasOlder] = useState(() =>
    older.some(({ id }) => id === chosen),
  );
  const shown = [
    { id: null, name: 'Automatic' },
    ...newest,
    ...(hasOlder ? older : []),
  ];
  return (
    <List aria-label="Model" navigable>
      {shown.map(({ id, name }) => (
        <ListOption
          key={id}
          title={name}
          chosen={id === chosen}
          onChoose={() => {
            if (id !== chosen) onChoose(id);
            onClose();
          }}
        />
      ))}
      {!hasOlder && older.length > 0 && (
        <ListItem>
          <button
            type="button"
            {...ROW_DATA}
            className={rowClass()}
            onClick={() => setHasOlder(true)}
          >
            <ListText>
              <ListTitle>
                <span className="text-muted-foreground">
                  {older.length === 1
                    ? '1 older model'
                    : `${older.length} older models`}
                </span>
              </ListTitle>
            </ListText>
            <ListChevron />
          </button>
        </ListItem>
      )}
    </List>
  );
}
