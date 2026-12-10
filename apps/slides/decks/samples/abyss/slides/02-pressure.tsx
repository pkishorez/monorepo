import { slide } from '@slides/kit';
import { Caption, Surface } from '../parts.tsx';

export default slide({
  title: 'Production is the deep sea',
  steps: 2,
  notes:
    'The specks rush upward: we are sinking. "Production is the deep sea: dark, enormous, and under pressure." Step 1: you cannot see it; you only see what glows. Step 2: so everything we know about it is a signal something chose to emit.',
  shot: [
    { camera: [2, 0, 11], target: [-4, 0, 0], swirl: 1.1, glow: 1 },
    { camera: [1, -0.5, 9] },
    { camera: [0, -1, 7], swirl: 1.3 },
  ],
  render: () => (
    <Caption label="−200 m · Pressure" title="Production is the deep sea.">
      <Surface at={1}>Dark, vast and under pressure. You never see it.</Surface>
      <Surface at={2}>You only see what glows.</Surface>
    </Caption>
  ),
});
