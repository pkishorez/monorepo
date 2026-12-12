import { Start } from '@kestack/kabuki/start';
import { apiLive } from './pages/api/index.ts';
import { router } from './pages/index.ts';
import { AppView } from './views/app.tsx';
import Document from './views/document.tsx';
import './views/styles.css';

export default Start.app({
  router,
  view: AppView,
  document: Document,
  layer: apiLive,
  queryCache: { maxEntries: 0 },
});
