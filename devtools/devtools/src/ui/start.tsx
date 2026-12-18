import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Layer } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/react/routing';
import { Toaster } from '@kestack/web-platform/ui/components/toast';
import { HomePageView } from './home/page.js';
import { routes } from './routes.js';
import { projectsLayer } from './services/projects/real/index.js';
import { NotFound } from './view.js';
import { WorktreePageView } from './worktree/page.js';
import './styles.css';

const Routed = Router.mount(routes, {
  notFound: NotFound,
  routes: {
    Home: { view: HomePageView },
    Worktree: {
      view: WorktreePageView,
      props: ({ query }) => ({ path: query.path }),
    },
  },
});

const DevToolsApp = View.app(Routed, {
  layer: Layer.mergeAll(projectsLayer(location.origin), Router.browser()),
  input: () => Routed.startAt(),
  name: '@kestack/devtools',
});

const root = document.getElementById('root');
if (root === null) throw new Error('DevTools root element is missing.');

createRoot(root).render(
  <StrictMode>
    <DevToolsApp />
    <Toaster />
  </StrictMode>,
);
