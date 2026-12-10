import { slide } from '@slides/kit';
import { Rule, Why } from '../parts.tsx';

export default slide({
  title: 'Rule 04: Big type, few words',
  steps: 2,
  notes:
    'The camera dips under the letters. "Big type, few words." Step 1: body text at forty pixels or more on a 1920 canvas; titles from eighty-four. Step 2: shared screens are compressed and scaled down; thin, small type is the first thing to go.',
  shot: [
    {
      form: 'big',
      camera: [-1, -3.5, 9],
      target: [-3.2, 0.2, 0],
      slabs: [0.2, 0.4, 0.6, 0.8, 1, 0, 0, 0, 0, 0, 0, 0],
    },
    { camera: [1, -1, 10] },
    { camera: [3, 1.5, 11] },
  ],
  render: () => (
    <Rule number="04" title="Big type, few words.">
      <Why at={1}>Body at forty pixels or more. Titles from eighty-four.</Why>
      <Why at={2}>
        A shared screen is compressed: thin small type goes first.
      </Why>
    </Rule>
  ),
});
