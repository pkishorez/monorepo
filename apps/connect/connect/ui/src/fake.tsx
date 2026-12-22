import { Layer } from 'effect';
import {
  KabukiDevtools,
  connect,
  makeLink,
} from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { AppView } from './actor-app/index.ts';
import { draw } from './draw.tsx';
import { replicaLayer } from './replica/index.ts';
import { world, worldLayer } from './world.ts';

const link = makeLink();

const Running = View.app(AppView, {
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
      storageKey="connect-ui:devtools"
    >
      <Running />
    </KabukiDevtools>
  );
}

draw(<Faked />);
