import { Layer } from 'effect';
import { MiniDevtools } from '@kestack/devtools-kabuki/mini';
import { Plugin } from '@kestack/connect-plugin/ui';
import { world } from '../src/fake.ts';
import { LibraryPlugin } from '../src/plugin.ts';
import { cards, LibraryView } from '../src/ui/actor-library/index.ts';
import { Items } from '../src/ui/replica/index.ts';
import { layer as address } from '../src/ui/services/address/real/index.ts';
import { layer as offline } from '../src/ui/services/offline/real/index.ts';
import './styles.css';

const page = Plugin.ui(LibraryPlugin, LibraryView, {
  shows: 'all',
  collections: [Items],
  cards,
  layer: Layer.merge(offline, address),
  fake: { world, Stories: MiniDevtools },
});

sessionStorage.setItem('connect:fake:library', 'on');
page.mount(document.getElementById('root')!);
