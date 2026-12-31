import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { defineAppUi } from '@kestack/connect-sdk/ui';
import { AppContract } from './contract.ts';
import { AppView } from './ui/actor.tsx';
import { replicaLayer } from './ui/replica.ts';
import './styles.css';

export default defineAppUi({
  contract: AppContract,
  app: (sdk) =>
    View.app(AppView, {
      layer: replicaLayer.pipe(Layer.provideMerge(sdk)),
      input: () => ({}),
      name: 'App',
    }),
});
