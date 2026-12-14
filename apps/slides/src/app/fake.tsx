import { Effect, Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Router } from '@kestack/kabuki/next/routing';
import { mount } from './mount.tsx';
import { decksLayer } from './services/decks/real/index.ts';
import { fakeMemoryLayer } from './control/services/memory/fake/index.ts';
import { showLinkLayer } from './services/show-link/real/index.ts';
import { computer } from './services/sources/fake/index.ts';
import { fakeWindowsLayer } from './services/windows/fake/index.ts';

const world = FakeWorld.make([computer]);

Object.assign(window, {
  fakeComputer: (control: string, payload: unknown = {}) =>
    Effect.runPromise(world.control('computer', control, payload)),
});

mount(
  Layer.mergeAll(
    world.layer,
    decksLayer(__DECK_ORIGIN__, __DECKS_DIR__),
    fakeWindowsLayer,
    showLinkLayer(),
    fakeMemoryLayer,
    Router.browser(),
  ),
);
