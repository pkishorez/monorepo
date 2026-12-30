import { fakeApp } from '@kestack/devtools-kabuki/fake-app';
import { View } from '@kestack/kabuki/react';
import { TodosView } from './ui/actor-todos/index.ts';
import { layer, world } from './world.ts';
import './fake.css';

const { attach, draw } = fakeApp(world);

draw(
  View.app(TodosView, {
    layer,
    input: () => ({}),
    name: 'Todos (fake)',
    attach: [attach],
  }),
);
