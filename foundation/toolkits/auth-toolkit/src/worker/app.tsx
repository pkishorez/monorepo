import { Start } from '@kestack/kabuki/next/start';
import { apiLive } from './pages/api/index.ts';
import { App } from './views/app.tsx';
import Document from './views/document.tsx';
import './views/styles.css';

export default Start.app({
  routed: App,
  name: 'auth',
  document: Document,
  layer: apiLive,
});
