import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { Fakes } from '../index.ts';

const scene = Scene.for(Fakes);

const button = (name: string) => Locator.role('button', { name });

export const scenes = [
  scene('runs a control of the clock', {
    steps: [Step.click(button('Clock')), Step.click(button('Skip an hour'))],
    expect: ({ model }) => model.refusal === null,
  }),
];
