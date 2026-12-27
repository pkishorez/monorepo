import { StrictMode } from 'react';
import { KabukiDevtools } from '@kestack/devtools-kabuki/app';
import { Connect, draw, link } from './app.tsx';
import { world } from './world.ts';

function Faked() {
  return (
    <KabukiDevtools
      runtime={Connect.useRuntime()}
      world={world}
      link={link}
      storageKey="connect-world:devtools"
    >
      <Connect />
    </KabukiDevtools>
  );
}

draw(
  <StrictMode>
    <Faked />
  </StrictMode>,
);
