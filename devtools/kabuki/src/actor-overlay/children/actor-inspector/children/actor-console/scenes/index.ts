import { Locator, Scene } from '@kestack/kabuki/fake';
import { Console } from '../index.ts';

const scene = Scene.for(Console);

const CODE = Locator.role('textbox', { name: 'Code' });

const RUN = Locator.role('button', { name: 'Run' });

export const scenes = [
  scene('runs code that returns a value', {
    steps: [scene.type(CODE, 'document.title'), scene.click(RUN)],
    expect: (console) =>
      console._tag === 'Ready' && console.model.runs.length === 1,
  }),
  scene('runs code that throws', {
    steps: [scene.type(CODE, 'throw new Error("no")'), scene.click(RUN)],
    expect: (console) => console.model.runs.length === 1,
    see: [Locator.role('alert'), Locator.text('It broke')],
  }),
];
