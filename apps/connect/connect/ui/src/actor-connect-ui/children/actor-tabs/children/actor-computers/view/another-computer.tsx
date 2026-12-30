import { PlusIcon } from 'lucide-react';
import { BringComputer } from '@kestack/connect-bring-computer';
import {
  List,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import type { Computer } from '../../../../../../replica/index.ts';

type Named = Pick<Computer, 'computerId' | 'name'>;

export function AnotherComputer({
  email,
  computers,
  problem,
  before,
  onOpen,
  onClose,
}: {
  readonly email: string;
  readonly computers: ReadonlyArray<Named>;
  readonly problem: string | null;
  readonly before: ReadonlyArray<string> | null;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}) {
  const arrived = computers.find(
    ({ computerId }) => before?.includes(computerId) === false,
  );
  return (
    <>
      <List card aria-label="More Computers" className="mt-7">
        <ListItem divider="glyph">
          <button
            type="button"
            {...ROW_DATA}
            className={rowClass()}
            onClick={onOpen}
          >
            <ListGlyph>
              <PlusIcon aria-hidden />
            </ListGlyph>
            <ListText>
              <ListTitle>Connect another Computer</ListTitle>
            </ListText>
          </button>
        </ListItem>
      </List>
      <Drawer
        open={before !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) onClose();
        }}
      >
        <DrawerContent>
          <DrawerTitle>Connect another Computer</DrawerTitle>
          <BringComputer
            which="another"
            email={email}
            arrived={arrived?.name ?? null}
            problem={problem}
          />
        </DrawerContent>
      </Drawer>
    </>
  );
}
