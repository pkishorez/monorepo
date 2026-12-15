import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { DialogBar } from '@kestack/web-platform/ui/components/dialog';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';

import type { Finding } from '../../logic/shared/index.js';

export function Problems({
  problems,
  warnings,
  onPick,
  onClose,
}: {
  readonly problems: ReadonlyArray<Finding>;
  readonly warnings: ReadonlyArray<Finding>;
  readonly onPick: (path: string) => void;
  readonly onClose: () => void;
}) {
  const found = [...problems, ...warnings];
  return (
    <Drawer open onOpenChange={(open) => open || onClose()}>
      <DrawerContent>
        <DialogBar>
          <DrawerTitle>Problems</DrawerTitle>
          <DrawerClose render={<Button variant="secondary">Close</Button>} />
        </DialogBar>
        {found.length === 0 ? (
          <p className="py-8 text-center text-body text-pretty text-muted-foreground">
            Nothing here breaks the rules.
          </p>
        ) : (
          <div className="-mx-4 max-h-[60dvh] min-h-0 overflow-y-auto overscroll-contain px-4">
            <List aria-label="Problems" navigable>
              {found.map(({ path, message, where }, index) => (
                <ListItem key={index}>
                  <button
                    type="button"
                    data-list-row=""
                    className={rowClass({ lines: 2 })}
                    onClick={() => onPick(path)}
                  >
                    <span
                      aria-hidden
                      className={`size-1.5 shrink-0 rounded-full ${index < problems.length ? 'bg-(--outline-broken)' : 'bg-muted-foreground'}`}
                    />
                    <ListText>
                      <span className="line-clamp-3 text-label">{message}</span>
                      <ListCaption>{where}</ListCaption>
                    </ListText>
                  </button>
                </ListItem>
              ))}
            </List>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
