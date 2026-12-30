import { fakeApp } from '@kestack/devtools-kabuki/fake-app';
import { View } from '@kestack/kabuki/react';
import { LibraryView } from './ui/actor-library/index.ts';
import { layer, world } from './world.ts';
import './fake.css';

const { attach, draw } = fakeApp(world);

draw(
  View.app(LibraryView, {
    layer,
    input: () => ({}),
    name: 'Library (fake)',
    attach: [attach],
  }),
);
