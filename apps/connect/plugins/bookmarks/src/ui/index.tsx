import { Plugin } from '@kestack/connect-plugin/ui';
import { BookmarksPlugin } from '../plugin.ts';
import { BookmarksReplica, BookmarksView } from './actor-bookmarks/index.ts';

export default Plugin.ui(BookmarksPlugin, BookmarksView, {
  shows: 'one',
  replicas: [BookmarksReplica],
});
