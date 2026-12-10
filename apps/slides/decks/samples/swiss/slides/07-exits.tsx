import { slide } from '@slides/kit';
import { Rule, Why } from '../parts.tsx';

export default slide({
  title: 'Rule 10: Leave faster than you arrive',
  steps: 2,
  notes:
    'Minus thirty percent. "Exits run about a third faster than entrances." Step 1: the room has already moved on; do not make them wait for the old slide to leave. Step 2: in the kit, a reveal arrives in 360 milliseconds and leaves in 240, both on a strong ease-out. Never ease-in on an entrance.',
  shot: [
    {
      form: 'faster',
      camera: [2, 2.5, 13],
      target: [-3.8, 0.3, 0],
      slabs: [1, 1, 1, 1, 1, 1, 1, 0.7, 0.7, 0.7, 0, 0],
    },
    { camera: [0, 1, 12] },
    { camera: [-2, 0.5, 12] },
  ],
  render: () => (
    <Rule number="10" title="Leave faster than you arrive.">
      <Why at={1}>
        The room has moved on. Do not make it wait for the old slide.
      </Why>
      <Why at={2}>
        In the kit: reveals in 360 ms, out in 240, strong ease-out, never
        ease-in.
      </Why>
    </Rule>
  ),
});
