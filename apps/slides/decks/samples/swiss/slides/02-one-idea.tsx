import { slide } from '@slides/kit';
import { Rule, Why } from '../parts.tsx';

export default slide({
  title: 'Rule 01: One idea per slide',
  steps: 2,
  notes:
    'The 12 collapses into a single 1, and the camera comes round its side: it is thick, it is an object. "One idea per slide." Step 1: if you need an "and" in the title, it is two slides. Step 2: slides are free; attention is not.',
  shot: [
    {
      form: 'one',
      camera: [-6, 2, 9],
      target: [-2.6, 0.4, 0],
      slabs: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    { camera: [-2, 1, 10] },
    { camera: [2, 0.5, 10] },
  ],
  render: () => (
    <Rule number="01" title="One idea per slide.">
      <Why at={1}>If the title needs an “and”, it is two slides.</Why>
      <Why at={2}>Slides are free. Attention is not.</Why>
    </Rule>
  ),
});
