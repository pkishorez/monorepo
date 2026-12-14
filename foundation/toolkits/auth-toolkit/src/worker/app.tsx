import type { Layer } from 'effect';
import { Start } from '@kestack/kabuki/next/start';
import { apiLive, type Api } from './pages/api/index.ts';
import type { Reloads, Toasts } from './pages/index.ts';
import { App } from './views/app.tsx';
import Document from './views/document.tsx';
import './views/styles.css';

type ProvidedByTheRoot = Toasts | Reloads;

export default Start.app({
  routed: App,
  name: 'auth',
  document: Document,
  layer: apiLive as Layer.Layer<Api | ProvidedByTheRoot>,
});
