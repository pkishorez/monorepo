import { Layer } from 'effect';
import { MiniDevtools } from '@kestack/devtools-kabuki/mini';
import { Plugin } from '@kestack/connect-plugin/ui';
import { world } from '../fake.ts';
import { LibraryPlugin } from '../plugin.ts';
import { cards, LibraryReplica, LibraryView } from './actor-library/index.ts';
import { layer as address } from './services/address/real/index.ts';
import { layer as offline } from './services/offline/real/index.ts';

export default Plugin.ui(LibraryPlugin, LibraryView, {
  shows: 'all',
  replicas: [LibraryReplica],
  cards,
  layer: Layer.merge(offline, address),
  fake: { world, Stories: MiniDevtools },
});
