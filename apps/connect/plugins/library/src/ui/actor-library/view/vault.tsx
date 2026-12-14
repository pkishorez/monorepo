import { FolderIcon, InboxIcon, PencilIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import {
  keyOf,
  placeName,
  type Shelf as Held,
  type Shown,
  shelvesOf,
  UNSORTED,
} from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import { Nothing } from './shared/index.ts';
import { Picture } from './thumb.tsx';

const plural = (count: number, one: string) =>
  `${count} ${one}${count === 1 ? '' : 's'}`;

const holds = (items: ReadonlyArray<Shown>) => {
  const videos = items.filter(({ kind }) => kind === 'video').length;
  const bookmarks = items.length - videos;
  return [
    videos > 0 ? plural(videos, 'video') : null,
    bookmarks > 0 ? plural(bookmarks, 'bookmark') : null,
  ]
    .filter((part) => part !== null)
    .join(', ');
};

function Shelf({
  self,
  shelf: { place, items },
}: {
  readonly self: Self;
  readonly shelf: Held;
}) {
  return (
    <button
      type="button"
      onClick={() => self.send({ _tag: 'PlacePicked', place })}
      className={rowClass({ lines: 2 })}
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted [&_svg]:size-4.5">
        {place === UNSORTED ? (
          <InboxIcon aria-hidden />
        ) : (
          <FolderIcon aria-hidden />
        )}
      </span>
      <ListText>
        <ListTitle>{placeName(place)}</ListTitle>
        <ListCaption>{holds(items)}</ListCaption>
      </ListText>
      <span aria-hidden className="flex shrink-0 -space-x-3">
        {items
          .filter(({ pictureUrl }) => (pictureUrl ?? null) !== null)
          .slice(0, 3)
          .map((item) => (
            <span
              key={keyOf(item)}
              className="relative size-9 overflow-hidden rounded-md border-2 border-background bg-muted"
            >
              <Picture item={item} />
            </span>
          ))}
      </span>
      <ListChevron />
    </button>
  );
}

export function Vault({ self }: { readonly self: Self }) {
  const shelves = shelvesOf(self);
  if (shelves.length === 0)
    return (
      <Nothing
        title="The Vault is empty"
        text="What you are done with is kept here, in folders."
      />
    );
  return (
    <List aria-label="Folders">
      {shelves.map((shelf) => (
        <ListItem key={shelf.place} divider="glyph">
          {shelf.place === UNSORTED ? (
            <Shelf self={self} shelf={shelf} />
          ) : (
            <ContextMenu
              label={shelf.place}
              items={
                <MenuItem
                  onClick={() =>
                    self.send({ _tag: 'RenameOpened', folder: shelf.place })
                  }
                >
                  <PencilIcon aria-hidden /> Rename
                </MenuItem>
              }
            >
              <Shelf self={self} shelf={shelf} />
            </ContextMenu>
          )}
        </ListItem>
      ))}
    </List>
  );
}
