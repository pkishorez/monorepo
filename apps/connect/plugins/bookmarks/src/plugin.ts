import { Plugin } from '@kestack/connect-plugin';
import {
  listBookmarks,
  removeBookmark,
  saveBookmark,
  searchBookmarks,
  setRead,
  setTags,
  watch,
} from './actions.ts';
import { bookmarksTable } from './tables.ts';

export const BookmarksPlugin = Plugin.define({
  name: 'bookmarks',
  title: 'Bookmarks',
  about:
    'Links saved on each Computer, each with its title, description and icon fetched from the page: save one, list or search them, tag them, mark them read, remove them. Video links are marked as videos.',
  minCli: '0.0.6',
  takesLinks: true,
  tables: [bookmarksTable],
  actions: [
    saveBookmark,
    listBookmarks,
    searchBookmarks,
    setRead,
    setTags,
    removeBookmark,
    watch,
  ],
});
