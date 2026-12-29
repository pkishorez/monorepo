import { useState } from 'react';
import { BrainIcon, XIcon } from 'lucide-react';
import { List, ListItem, rowClass } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import type { MemorySeen } from '../../../../../../replica/index.ts';
import { removedNotice } from '../../../view/shared/index.ts';
import { LoadingRows } from './shared/index.ts';

export function Memory({
  computer,
  memories,
  away,
  forgotten,
  isOff,
  onForget,
  onUndo,
}: {
  readonly computer: string;
  readonly memories: ReadonlyArray<MemorySeen> | null;
  readonly away: string | null;
  readonly forgotten: string | null;
  readonly isOff: boolean;
  readonly onForget: (memoryId: string) => void;
  readonly onUndo: () => void;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        aria-label="What it remembers"
        onClick={() => setOpen(true)}
      >
        <BrainIcon aria-hidden />
      </Button>
      <Drawer open={isOpen} onOpenChange={setOpen}>
        <DrawerContent>
          <DrawerTitle>What it remembers</DrawerTitle>
          <DrawerDescription>
            Every chat on {computer} starts with these.
          </DrawerDescription>
          {forgotten !== null &&
            removedNotice(forgotten, onUndo, isOff).content}
          {memories === null && away === null && <LoadingRows />}
          {memories === null && away !== null && (
            <p className="py-6 text-body text-pretty text-muted-foreground">
              This shows here once {computer} is back.
            </p>
          )}
          {memories?.length === 0 && (
            <p className="py-6 text-body text-pretty text-muted-foreground">
              Nothing yet. Tell it in any chat, such as “Always keep answers
              short”.
            </p>
          )}
          {memories !== null && memories.length > 0 && (
            <List aria-label="What it remembers" className="py-2">
              {memories.map(({ memoryId, text }) => (
                <ListItem key={memoryId}>
                  <div className={rowClass({ press: false })}>
                    <p className="min-w-0 flex-1 text-control text-pretty wrap-anywhere">
                      {text}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Forget “${text}”`}
                      disabled={isOff}
                      onClick={() => onForget(memoryId)}
                    >
                      <XIcon aria-hidden />
                    </Button>
                  </div>
                </ListItem>
              ))}
            </List>
          )}
          <DrawerActions>
            <DrawerClose render={<Button />}>Done</DrawerClose>
          </DrawerActions>
        </DrawerContent>
      </Drawer>
    </>
  );
}
