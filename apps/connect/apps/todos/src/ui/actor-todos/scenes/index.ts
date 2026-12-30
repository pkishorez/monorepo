import { Locator, Scene } from '@kestack/kabuki/fake';
import { Todos, TodosView } from '../index.ts';

const scene = Scene.for(Todos, { view: TodosView });

export const scenes = [
  scene.opens('Opens Todos, with nothing in it yet', {
    see: [
      Locator.text('Nothing to do'),
      Locator.role('button', { name: 'Add a todo' }),
    ],
  }),
];
