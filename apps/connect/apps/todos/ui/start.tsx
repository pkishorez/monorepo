import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { AppView } from './actor-app/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { connectUiLayer } from './services/connect-ui/real/index.ts';
import { todosServerLayer } from './services/todos-server/real/index.ts';

const Todos = View.app(AppView, {
  layer: replicaLayer.pipe(
    Layer.provideMerge(
      Layer.merge(
        connectUiLayer,
        todosServerLayer(`${location.origin}/server`),
      ),
    ),
    Layer.provideMerge(ReplicaMemory.layer()),
  ),
  name: 'Todos',
});

draw(<Todos />);
