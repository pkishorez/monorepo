import { useState } from 'react';
import { List, ListItem } from '@kestack/web-platform/ui/blocks/list';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  choosingOf,
  isWritable,
  keyOf,
  type Shown,
} from '../logic/shared/index.ts';
import { PickRow } from './pick-row.tsx';
import type { Self } from './props.ts';
import { choicesOf, chosenOf } from './wants.ts';

function Choices({
  self,
  item,
  live,
}: {
  readonly self: Self;
  readonly item: Shown;
  readonly live: boolean;
}) {
  return (
    <List aria-label="What to keep">
      {choicesOf(item.kind).map(({ want, title, text }) => (
        <ListItem key={want}>
          <PickRow
            title={title}
            text={text}
            picked={want === chosenOf(item.kind, item.want)}
            disabled={!live || !isWritable(item)}
            onPick={() =>
              self.send({
                _tag: 'WantPicked',
                computer: item.computer,
                id: item.id,
                want,
              })
            }
          />
        </ListItem>
      ))}
    </List>
  );
}

export function Choosing({ self }: { readonly self: Self }) {
  const found = choosingOf(self);
  const [kept, setKept] = useState(found);
  if (
    found !== null &&
    (kept === null || keyOf(found) !== keyOf(kept) || found.want !== kept.want)
  )
    setKept(found);
  const shown = found ?? kept;
  return (
    <Drawer
      open={self.model.choosing !== null}
      onOpenChange={(open) => {
        if (!open) self.send({ _tag: 'ChoosingClosed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>What to keep</DrawerTitle>
        {shown !== null && (
          <>
            <DrawerDescription className="line-clamp-2">
              {shown.title}
            </DrawerDescription>
            <Choices self={self} item={shown} live={found !== null} />
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}
