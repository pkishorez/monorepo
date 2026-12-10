import { slide } from '@slides/kit';
import { Caption, Surface } from '../parts.tsx';

export default slide({
  title: 'Logs are marine snow',
  steps: 1,
  notes:
    'Still in the snow, but now we look up at it. "Logs are marine snow. Everything drifts down, all the time, and nothing is connected to anything else." Step 1: grep is a torch: it lights a small circle and leaves the rest dark. Wave the pointer to show it.',
  shot: [
    {
      camera: [-3, -4, 6],
      target: [-2, 2, -2],
      palette: ['#0a4f66', '#c9fbff'],
      swirl: 1.5,
      spin: 0.04,
    },
    { camera: [-2, -3, 4] },
  ],
  render: () => (
    <Caption label="−1,000 m · Logs" title="Logs are marine snow.">
      <Surface at={1}>
        Everything falls, nothing connects. Searching them is a torch: one small
        circle of light.
      </Surface>
    </Caption>
  ),
});
