import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { defineAppUi } from '@kestack/connect-sdk/ui';
import { AppView } from './actor-app/index.ts';
import { replicaLayer } from './replica/index.ts';
import { TodosContract } from './server/rpc/todos/contract/index.ts';
import { todosServerLayer } from './services/todos-server/real/index.ts';
import './styles.css';

export default defineAppUi({
  contract: TodosContract,
  app: (sdk) =>
    View.app(AppView, {
      layer: replicaLayer.pipe(
        Layer.provideMerge(todosServerLayer),
        Layer.provideMerge(sdk),
      ),
      input: () => ({}),
      name: 'Todos',
    }),
});
