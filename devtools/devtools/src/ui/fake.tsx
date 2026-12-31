import { fakeApp } from '@kestack/devtools-kabuki/fake-app';
import { View } from '@kestack/kabuki/react';
import { watchKeyboard } from '@kestack/web-platform/ui/foundations';
import { Routed } from './routed.js';
import { layer, world } from './world.js';
import './styles.css';

watchKeyboard();

const { attach, draw } = fakeApp(world);

draw(
  View.app(Routed, {
    layer,
    input: () => Routed.startAt(),
    name: 'DevTools (fake)',
    attach: [attach],
  }),
);
