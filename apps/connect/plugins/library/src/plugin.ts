import { Plugin } from '@kestack/connect-plugin';
import {
  cancelTrim,
  itemCuts,
  itemInfo,
  itemSummary,
  itemTranscript,
  listItems,
  moveItem,
  removeItem,
  renameFolder,
  retryItem,
  saveItem,
  trimItem,
  watch,
  watchedItem,
} from './actions.ts';
import { libraryTable } from './tables.ts';

export const LibraryPlugin = Plugin.define({
  name: 'library',
  title: 'Library',
  about:
    'The videos and bookmarks the User keeps, saved on each Computer. Up next holds what to watch or read now; the Vault holds the rest, in folders. Save any link: a video is downloaded, cut shorter without pauses, fillers and ads, and summed up; any other page is kept with a summary. List and find items, move them between Up next and the Vault’s folders, read a transcript, a summary or what was cut, and delete one.',
  minCli: '0.0.6',
  runs: ['process'],
  takesLinks: true,
  tables: [libraryTable],
  actions: [
    saveItem,
    listItems,
    itemInfo,
    moveItem,
    renameFolder,
    watchedItem,
    retryItem,
    removeItem,
    trimItem,
    cancelTrim,
    itemTranscript,
    itemSummary,
    itemCuts,
    watch,
  ],
});
