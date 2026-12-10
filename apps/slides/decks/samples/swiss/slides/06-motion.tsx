import { slide } from '@slides/kit';
import { Rule, Why } from '../parts.tsx';

export default slide({
  title: 'Rule 08: Motion explains',
  steps: 2,
  notes:
    'The dot stretches into an arrow and the camera travels the way it points. "Motion explains: reveal in the order you speak, move what continues." Step 1: an arrow that arrives from the left tells you where it came from. Step 2: if a movement answers no question, cut it.',
  shot: [
    {
      form: 'arrow',
      camera: [-7, 1, 9],
      target: [-2.8, 0.3, 0],
      palette: ['#111111', '#3a3a3a'],
      slabs: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0, 0, 0, 0],
    },
    { camera: [-2, 0.8, 10] },
    { camera: [4, 0.6, 10] },
  ],
  render: () => (
    <Rule number="08" title="Motion explains.">
      <Why at={1}>Reveal in the order you speak; move what carries on.</Why>
      <Why at={2}>If a movement answers no question, cut it.</Why>
    </Rule>
  ),
});
