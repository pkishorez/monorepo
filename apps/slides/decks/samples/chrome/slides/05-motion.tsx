import { slide } from '@slides/kit';
import { Launch, Point } from '../parts.tsx';

export default slide({
  title: 'Motion that flows',
  steps: 2,
  notes:
    'The brackets unwind into a helix that wraps the drop, and the camera rises along it. "Slides never cut. The world behind your words keeps flying." Step 1: one camera move from first slide to last. Step 2: every reveal lands in under four hundred milliseconds, so it always keeps up with you.',
  shot: [
    {
      form: 'helix',
      camera: [-1, -2, 12],
      target: [-3, 0, 0],
      palette: ['#ffb3e1', '#9be7ff'],
      spin: 0.25,
      swirl: 0.12,
      blob: { at: [0, 0, 0], scale: 1.2, wobble: 0.35 },
    },
    { camera: [0, 0.5, 11] },
    { camera: [1, 3, 10], target: [-3, 1.5, 0] },
  ],
  render: () => (
    <Launch label="Motion" title="It never cuts." accent="It flows.">
      <Point at={1}>One camera move, first slide to last.</Point>
      <Point at={2}>
        Every reveal lands in under 400 ms. It keeps up with you.
      </Point>
    </Launch>
  ),
});
