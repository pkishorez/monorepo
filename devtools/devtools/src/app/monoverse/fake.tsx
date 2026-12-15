import { createRoot } from 'react-dom/client';
import { Layer } from 'effect';
import { connect } from '@kestack/devtools-kabuki/app';
import { FakeWorld } from '@kestack/kabuki/fake';
import { View } from '@kestack/kabuki/react';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';

import { MonoverseView } from './actor-monoverse/index.js';
import { monoverseStories } from './actor-monoverse/stories/index.js';
import { placeOf } from './page.js';
import { readsLayer } from './replica/index.js';
import { projectsFake } from './services/projects/fake/index.js';
import '../styles.css';

const world = FakeWorld.make([projectsFake], { stories: monoverseStories });

const FakeMonoverse = View.app(MonoverseView, {
  layer: readsLayer.pipe(
    Layer.provideMerge(Layer.merge(world.layer, ReplicaMemory.layer())),
  ),
  input: () => placeOf({}),
  name: 'monoverse',
  attach: [connect({ world, url: 'http://127.0.0.1:14400' })],
});

const root = document.getElementById('root');
if (root === null) throw new Error('The page has no root element.');

createRoot(root).render(
  <div className="h-dvh overflow-hidden">
    <FakeMonoverse />
  </div>,
);
