import { Layer } from 'effect';
import { Router } from '@kestack/kabuki/next/routing';
import { mount } from './mount.tsx';
import { decksLayer } from './services/decks/real/index.ts';
import { memoryLayer } from './control/services/memory/real/index.ts';
import { showLinkLayer } from './services/show-link/real/index.ts';
import { sourcesLayer } from './services/sources/real/index.ts';
import { windowsLayer } from './services/windows/real/index.ts';

const bridge = window.slides;
if (bridge === undefined)
  throw new Error('Slides runs inside its desktop app; open the Slides app.');

mount(
  Layer.mergeAll(
    decksLayer(bridge.deckOrigin, bridge.decksDir),
    sourcesLayer(bridge),
    windowsLayer(bridge),
    showLinkLayer(),
    memoryLayer,
    Router.browser(),
  ),
);
