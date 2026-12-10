import { slide } from '@slides/kit';
import { Rule, Why } from '../parts.tsx';

export default slide({
  title: 'Rule 06: One accent does the work',
  steps: 1,
  notes:
    'Everything turns red, then everything except one dot goes back to ink. "One accent colour, doing work." Step 1: if red means "look here", it cannot also decorate the corners. Every other colour on the slide is quiet.',
  shot: [
    {
      form: 'dot',
      camera: [0, 1, 11],
      target: [-3.6, 0.2, 0],
      palette: ['#ff3b1f', '#ff6a4d'],
      slabs: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
    },
    { camera: [-1, 0.6, 9.5] },
  ],
  render: () => (
    <Rule number="06" title="One accent does the work.">
      <Why at={1}>
        If red means “look here”, it cannot also decorate the corners.
      </Why>
    </Rule>
  ),
});
