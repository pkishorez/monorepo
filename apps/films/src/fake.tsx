import {
  KabukiDevtools,
  connect,
  makeLink,
} from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { AppView } from './actor-app/index.ts';
import { draw } from './draw.tsx';
import { world } from './world.ts';

const link = makeLink();

const Running = View.app(AppView, {
  layer: world.layer,
  input: () => ({}),
  name: 'Films (fake)',
  attach: [connect({ world, link })],
});

function Faked() {
  return (
    <KabukiDevtools
      runtime={Running.useRuntime()}
      world={world}
      link={link}
      storageKey="films:devtools"
    >
      <Running />
    </KabukiDevtools>
  );
}

draw(<Faked />);
