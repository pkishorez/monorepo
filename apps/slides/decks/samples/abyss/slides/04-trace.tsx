import { slide } from '@slides/kit';
import { Caption, Surface } from '../parts.tsx';

export default slide({
  title: 'A trace is a current',
  steps: 2,
  notes:
    'The snow lines up into currents. "A trace is a current: one request, followed from the moment it enters to the moment it leaves." Step 1: the bright lane in the middle is ours. Step 2: every service it passes through adds a span, so the current has a shape you can read.',
  shot: [
    {
      form: 'current',
      camera: [-5, 1, 10],
      target: [-1.5, -0.5, 0],
      palette: ['#0f6f8c', '#ff7ad9'],
      swirl: 0.15,
      spin: 0,
      glow: 1.2,
    },
    { camera: [-1, 0.5, 8], target: [-2, -0.4, 0] },
    { camera: [4, 0.2, 7], target: [-3, -0.3, 0] },
  ],
  render: () => (
    <Caption label="−1,800 m · Traces" title="A trace is a current.">
      <Surface at={1}>
        Follow one request, end to end. The bright lane is ours.
      </Surface>
      <Surface at={2}>
        Each service it crosses adds a span: the current gets a shape.
      </Surface>
    </Caption>
  ),
});
