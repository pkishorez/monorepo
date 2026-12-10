import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import { Slides } from './actor.ts';
import { SlidesView } from './view.tsx';
import './styles.css';

const router = Router.define(Slides);

export const Routed = Router.view(router, SlidesView);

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
