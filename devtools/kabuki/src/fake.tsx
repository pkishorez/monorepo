import { View } from '@kestack/kabuki/react';
import { OverlayView, WIDTH } from './actor-overlay/index.ts';
import { fakeApp } from './fake-app/index.ts';
import { layer, world } from './world.ts';

const { attach, draw } = fakeApp(world);

const App = View.app(OverlayView, {
  layer,
  input: () => ({
    shown: 'Open',
    width: WIDTH,
    button: { x: 0, y: 0.7 },
    shortcut: 'ctrl+.',
    isOutsideApp: false,
  }),
  name: 'DevTools in a page (fake)',
  attach: [attach],
});

const Notes = () => (
  <>
    <main className="flex flex-col gap-1 p-6">
      <h1 className="text-lede">Groceries</h1>
      <p className="text-body text-muted-foreground">Buy milk</p>
    </main>
    <App />
  </>
);

draw(Object.assign(Notes, { useRuntime: App.useRuntime }));
