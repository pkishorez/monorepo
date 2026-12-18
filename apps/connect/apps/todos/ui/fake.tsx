import { Layer } from 'effect';
import { KabukiDevtools, connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { AppView } from './actor-app/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { world } from './world.ts';

const Running = View.app(AppView, {
  layer: replicaLayer.pipe(
    Layer.provideMerge(world.layer),
    Layer.provideMerge(ReplicaMemory.layer()),
  ),
  name: 'Todos (fake)',
  attach: [connect({ world })],
});

function Faked() {
  return (
    <KabukiDevtools
      runtime={Running.useRuntime()}
      world={world}
      storageKey="todos:devtools"
    >
      <Running />
    </KabukiDevtools>
  );
}

draw(<Faked />);
