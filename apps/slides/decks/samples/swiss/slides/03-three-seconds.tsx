import { slide } from '@slides/kit';
import { Rule, Why } from '../parts.tsx';

export default slide({
  title: 'Rule 02: Read in three seconds',
  steps: 1,
  notes:
    '"A slide is read in three seconds from the back of the room." Step 1: if it takes longer, the room reads instead of listening to you. Put the script in the speaker notes, like this one.',
  shot: [
    {
      form: 'three',
      camera: [5, -1.5, 10],
      target: [-3.4, 0.3, 0],
      slabs: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    },
    { camera: [3, 0.5, 11] },
  ],
  render: () => (
    <Rule number="02" title="Read in three seconds.">
      <Why at={1}>
        Longer, and the room reads instead of listening. The script lives in the
        notes.
      </Why>
    </Rule>
  ),
});
