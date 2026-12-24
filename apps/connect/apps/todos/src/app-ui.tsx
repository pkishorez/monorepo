import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { defineAppUi } from '@kestack/connect-sdk/ui';
import { TodosView } from './ui/actor-todos/index.ts';
import { replicaLayer } from './ui/replica/index.ts';
import { TodosContract } from './server/rpc/todos/contract/index.ts';
import './styles.css';

export default defineAppUi({
  contract: TodosContract,
  app: (sdk) =>
    View.app(TodosView, {
      layer: replicaLayer.pipe(Layer.provideMerge(sdk)),
      input: () => ({}),
      name: 'Todos',
    }),
});
