import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/next/routing';
import { KabukiPageView } from './kabuki/page.js';
import { sessionsLayer } from './kabuki/services/sessions/real/index.js';
import { preferencesLayer } from './lotel/services/preferences/real/index.js';
import { telemetryLayer } from './lotel/services/telemetry/real/index.js';
import { toastsLayer } from './lotel/services/toasts/real/index.js';
import { LotelView } from './lotel/actor-lotel/index.js';
import { MonoversePageView, placeOf } from './monoverse/page.js';
import { projectsLayer } from './monoverse/services/projects/real/index.js';
import { routes } from './routes.js';
import { DevToolsView, Home, NotFound } from './view.js';
import './styles.css';

const Routed = Router.mount(routes, {
  view: DevToolsView,
  notFound: NotFound,
  routes: {
    Home: { layout: Home },
    Lotel: { view: LotelView, input: () => ({}) },
    Monoverse: {
      view: MonoversePageView,
      props: ({ query }) => ({ place: placeOf(query) }),
    },
    Kabuki: {
      view: KabukiPageView,
      props: ({ query }) => ({ session: query.session ?? null }),
    },
  },
});
const origin = location.origin;

const DevToolsApp = View.app(Routed, {
  layer: Layer.mergeAll(
    telemetryLayer(origin),
    preferencesLayer,
    toastsLayer,
    projectsLayer(origin),
    sessionsLayer(origin),
    Router.browser(),
  ),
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
