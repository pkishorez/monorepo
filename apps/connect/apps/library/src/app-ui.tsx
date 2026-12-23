import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { defineAppUi } from '@kestack/connect-sdk/ui';
import { LibraryContract } from './server/rpc/library/contract/index.ts';
import { LibraryView } from './ui/actor-library/index.ts';
import { replicaLayer } from './ui/replica/index.ts';
import './styles.css';

export default defineAppUi({
  contract: LibraryContract,
  app: (sdk) =>
    View.app(LibraryView, {
      layer: replicaLayer.pipe(Layer.provideMerge(sdk)),
      input: () => ({}),
      name: 'Library',
    }),
});
