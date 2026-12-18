import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { KabukiPageView } from './kabuki/page.js';
import { sessionsLayer } from './kabuki/services/sessions/real/index.js';
import { routes } from './routes.js';
import { NotFound, Shell } from './view.js';
import './styles.css';

const Routed = Router.mount(routes, {
  layout: Shell,
  notFound: NotFound,
  routes: {
    Kabuki: {
      view: KabukiPageView,
      props: ({ query }) => ({ session: query.session ?? null }),
    },
  },
});
const origin = location.origin;

const DevToolsApp = View.app(Routed, {
  layer: Layer.mergeAll(sessionsLayer(origin), Router.browser()),
  input: () => Routed.startAt(),
  name: '@kestack/devtools',
});

const root = document.getElementById('root');
if (root === null) throw new Error('DevTools root element is missing.');

createRoot(root).render(
  <StrictMode>
    <DevToolsApp />
  </StrictMode>,
);
