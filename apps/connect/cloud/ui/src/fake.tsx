import { fakeApp } from '@kestack/devtools-kabuki/fake-app';
import { View } from '@kestack/kabuki/react';
import { CloudUiView } from './actor-cloud-ui/index.ts';
import { layer, world } from './world.ts';
import './styles.css';

const { attach, draw } = fakeApp(world);

draw(
  View.app(CloudUiView, {
    layer,
    input: () => ({ startsCovered: false }),
    name: 'Cloud (fake)',
    attach: [attach],
  }),
);
