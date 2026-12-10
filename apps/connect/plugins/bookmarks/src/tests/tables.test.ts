import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { BookmarkRecord, bookmarksTable } from '../tables.ts';

it('keeps the bookmarks table safe to ship', async () => {
  await expectTableShippable(bookmarksTable, './table.snapshot.json');
});

it('reads a Bookmark at every version it could have been stored at', async () => {
  await expectUpgradable(BookmarkRecord);
});
