import { fakeApp } from '@kestack/devtools-kabuki/fake-app';
import { View } from '@kestack/kabuki/react';
import { ConnectUiView } from './actor-connect-ui/index.ts';
import { layer, world } from './world.ts';
import './fake.css';

const { attach, draw } = fakeApp(world);

draw(
  View.app(ConnectUiView, {
    layer,
    input: () => ({}),
    name: 'Connect (fake)',
    attach: [attach],
  }),
);
