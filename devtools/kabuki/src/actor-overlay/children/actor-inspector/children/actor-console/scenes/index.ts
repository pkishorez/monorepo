import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { Console } from '../index.ts';

const scene = Scene.for(Console);

const CODE = Locator.role('textbox', { name: 'Code' });

const RUN = Locator.role('button', { name: 'Run' });

export const scenes = [
  scene('runs code that returns a value', {
    steps: [Step.type(CODE, 'document.title'), Step.click(RUN)],
    expect: (console) =>
      console._tag === 'Ready' && console.model.runs.length === 1,
  }),
  scene('runs code that throws', {
    steps: [Step.type(CODE, 'throw new Error("no")'), Step.click(RUN)],
    expect: (console) => console.model.runs.length === 1,
    see: [Locator.role('alert'), Locator.text('It broke')],
  }),
];
