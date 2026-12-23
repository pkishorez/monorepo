import { Layer } from 'effect';
import {
  KabukiDevtools,
  connect,
  makeLink,
} from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { CloudUiView } from './actor-cloud-ui/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { world, worldLayer } from './world.ts';

const link = makeLink();

const Running = View.app(CloudUiView, {
  layer: replicaLayer.pipe(
    Layer.provideMerge(worldLayer),
    Layer.provideMerge(ReplicaMemory.layer()),
  ),
  input: () => ({}),
  name: 'Connect (fake)',
  attach: [connect({ world, link })],
});

function Faked() {
  return (
    <KabukiDevtools
      runtime={Running.useRuntime()}
      world={world}
      link={link}
      storageKey="cloud-ui:devtools"
    >
      <Running />
    </KabukiDevtools>
  );
}

draw(<Faked />);
