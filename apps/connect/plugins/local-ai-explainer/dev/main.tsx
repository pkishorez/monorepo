import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { world } from '../src/ui/fake.ts';
import page from '../src/ui/index.tsx';
import './styles.css';

const given = () => Promise.resolve(world);

const App = View.app(page.Page, {
  name: 'local-ai-explainer',
  layer: world.layer,
  attach: [connect({ world: given })],
});

function Playground() {
  return (
    <KabukiDevtools
      runtime={App.useRuntime()}
      world={given}
      storageKey="local-ai-explainer:devtools"
    >
      <div className="h-full">
        <App />
      </div>
    </KabukiDevtools>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Playground />
  </StrictMode>,
);
