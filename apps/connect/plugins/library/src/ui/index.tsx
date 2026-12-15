import { Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin/ui';
import { LibraryPlugin } from '../plugin.ts';
import { cards, LibraryView } from './actor-library/index.ts';
import { Items } from './replica/index.ts';
import { layer as address } from './services/address/real/index.ts';
import { layer as offline } from './services/offline/real/index.ts';

export default Plugin.ui(LibraryPlugin, LibraryView, {
  shows: 'all',
  collections: [Items],
  cards,
  layer: Layer.merge(offline, address),
});
