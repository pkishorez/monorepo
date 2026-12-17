import { Start } from '@kestack/kabuki/react/start';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { apiLive } from './pages/api/index.ts';
import { pagesLayer } from './pages/index.ts';
import { App } from './views/app.tsx';
import Document from './views/document.tsx';
import { Pwa } from './views/pwa.tsx';
import { Shell } from './views/shell.tsx';
import './views/styles.css';

export default Start.app({
  routed: App,
  name: 'auth',
  document: Document,
  layer: pagesLayer(apiLive, ReplicaIdb.layer({ prefix: 'auth-pages' })),
  around: (app) => <Pwa>{app}</Pwa>,
  loading: <Shell />,
});
