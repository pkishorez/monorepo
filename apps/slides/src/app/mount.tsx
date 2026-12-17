import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { ControlView } from './control/actor-control/index.ts';
import { LibraryView } from './library/actor-library/index.ts';
import { routes } from './routes.ts';
import { StageView } from './stage/actor-stage/index.ts';
import './styles.css';

export const Routed = Router.mount(routes, {
  routes: {
    Library: { view: LibraryView },
    Control: {
      view: ControlView,
      input: ({ query }) => ({ deck: query.deck ?? null }),
    },
    Stage: {
      view: StageView,
      input: ({ query }) => ({ deck: query.deck ?? null }),
    },
  },
});

export const mount = (
  layer: Layer.Layer<never, never, never>,
  around?: (app: React.ReactNode) => React.ReactNode,
) => {
  const App = View.app(Routed, {
    layer: layer as never,
    input: () => Routed.startAt(),
    name: 'slides',
  });
  const root = document.getElementById('root');
  if (root === null) throw new Error('The Slides root element is missing.');
  createRoot(root).render(
    <StrictMode>{around ? around(<App />) : <App />}</StrictMode>,
  );
};
