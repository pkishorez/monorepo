import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  KabukiDevtools,
  connect,
  makeLink,
} from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { ConnectUiView } from './actor-connect-ui/index.ts';
import { world, worldLayer } from './world.ts';
import './fake.css';

const link = makeLink();

const Running = View.app(ConnectUiView, {
  layer: worldLayer,
  input: () => ({}),
  name: 'Connect UI (fake)',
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

const root = document.getElementById('root');
if (root === null) throw new Error('The root element is missing.');
createRoot(root).render(
  <StrictMode>
    <Faked />
  </StrictMode>,
);
