import { FolderIcon, InboxIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  keyOf,
  placeName,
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
      {shelves.map(({ place, items }) => (
        <ListItem key={place} divider="glyph">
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
                .filter(({ picture }) => picture !== null)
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
        </ListItem>
      ))}
    </List>
  );
}
