import { Layer } from 'effect';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { browser } from '@kestack/auth-toolkit/client/browser';
import { connect } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import { ReplicaIdb } from '@kestack/replica-toolkit/idb';
import { todosClientLayer } from '../../todos/client/index.ts';
import { WebsiteView } from './actor-website/index.ts';
import { replicaLayer } from './replica/index.ts';
import './styles.css';

const layer = replicaLayer.pipe(
  Layer.provideMerge(todosClientLayer(import.meta.env.VITE_TODOS_URL)),
  Layer.provideMerge(browser({ url: import.meta.env.VITE_AUTH_URL })),
  Layer.provideMerge(ReplicaIdb.layer({ prefix: 'samples-website' })),
);

const Website = View.app(WebsiteView, {
  layer,
  input: () => ({}),
  name: 'Samples website',
  attach: [connect()],
});

const root = document.getElementById('root');
if (root === null) throw new Error('The root element is missing.');
createRoot(root).render(
  <StrictMode>
    <Website />
  </StrictMode>,
);
